import type {
  CapturePolicy,
  CaseInspection,
  CommandSpec,
  DecodedRunExplanation,
  ProcedureDefinition,
  ProjectFact,
  ProjectProfile,
  ProjectProfileProposal,
  SignalInspection,
  StudioActKind,
  StudioBriefProposal,
  StudioCase,
  StudioCaseProposal,
  StudioCheck,
  StudioCommand,
  StudioCompletionCondition,
  StudioDecision,
  StudioExternalRef,
  StudioFact,
  StudioFailure,
  StudioIntendedProcedure,
  StudioNextCommand,
  StudioOpenSignal,
  StudioProcedure,
  StudioProcedureProposal,
  StudioProfileDrift,
  StudioProfileProposal,
  StudioProject,
  StudioProposals,
  StudioRunGrouping,
  StudioRunLock,
  StudioPublishFacts,
  StudioPublishGrant,
  StudioRun,
  StudioSignal,
  StudioSignalEnvelopeProposal,
  StudioSnapshot,
  StudioSourceRevision,
  StudioStep,
  StudioStepExecution,
  StudioTimelineEntry,
} from '@continuity/contracts/runtime';
import { canonicalJson, toRecord } from '@continuity/contracts/runtime';

import { DECISION_REASON_CODES, type DecisionReasonCode } from './context.js';
import type { QueryPorts } from '../capabilities.js';
import type {
  ApplicationPorts,
  CommittedBriefArtifact,
  CommittedCaseProposalArtifact,
  CommittedProcedureArtifact,
  CommittedSignalEnvelopeArtifact,
  LockHolder,
  LockPort,
} from '../ports.js';
import { renderDelegationDetails, renderPublicationRows } from '../explanation-text.js';
import { runFromPageRefusal } from '../publication.js';
import { summarizeProfileDiff } from '../profile-diff.js';
import { rescanPreview } from './onboarding.js';
import { reviewedArtifactKey } from '../reviewed-artifact.js';
import { withReadSession, type ReadSession } from './read-session.js';
import { resumeReadiness, type ResumeReadiness } from './resume-plan.js';
import {
  explainRun,
  inspectCase,
  inspectSignal,
  listAcceptedBriefs,
  listCases,
  listRuns,
  listSignals,
  type ListedBrief,
  type ListedCase,
  type ListedRun,
  type ListedSignal,
} from './queries.js';

/**
 * The Studio snapshot query (ADR-0031 D-E): **one payload, two renderings**.
 *
 * It is deliberately built in two halves, because the honest claim about it is
 * a claim about its inputs:
 *
 * - {@link composeStudioSnapshot} is a **pure function**. Its signature is the
 *   list of existing query results, it has no ports in it at all, and it can
 *   therefore reach no file, no child process and no network by construction;
 * - {@link buildStudioSnapshot} calls the existing application queries —
 *   `listSignals`, `listCases`, `listRuns`, `listAcceptedBriefs`,
 *   `inspectSignal`, `inspectCase` and `explainRun` — over the one
 *   {@link ReadSession} its caller opened, and hands the results to the
 *   composer. It reads nothing else, and a test asserts that by observing which
 *   ports it touches: no command runner, no workspace, no tracker, no
 *   publication port, no model, and no append.
 *
 * **One clause of that list changed in increment 39, and every other clause is
 * what it was** (ADR-0062 D-6). The build now *inspects* the run lock — one
 * reading, inside the one document build — and it still **takes no lock, sweeps
 * nothing and appends nothing**, which is why a short read command still
 * succeeds while a Run executes (C3). The narrowed port on
 * {@link StudioDocumentSources} is what makes that a property rather than a
 * promise: `acquire` and `reclaimIfStale` are not on the type, and
 * {@link StudioProposalSources} — what the three act preflights take — has no
 * lock member at all.
 *
 * `listAcceptedBriefs` is the one input this list gained after the first
 * increment (ADR-0032 D-I). ADR-0031 deviation 5 left the Project view listing
 * accepted Procedures but not accepted Briefs, and stated the gap on the page
 * rather than reaching past the declared list to close it. The honest close is
 * to **extend the declared list** with a query on the same footing as the
 * others, which is what happened: the rule that makes the snapshot's provenance
 * checkable is intact, and the port-surface test still passes unchanged, because
 * the new query reads the same projection the other three read.
 *
 * That is what makes "Studio shows the same facts the CLI shows, because it
 * asks the same questions" a property rather than a promise, and it is the
 * structural answer to ADR-0003's own stated risk: equivalent surfaces must not
 * evolve into independent implementations of the Case lifecycle.
 *
 * **Sanitization is inherited, not re-implemented.** The run explanation
 * already replaces the project root with `<project>`, bounds output, excludes
 * raw prompts and model reasoning, and counts its redactions. Because this is a
 * pure function of those results, every one of those properties holds here by
 * construction.
 */

// ------------------------------------------------------------- the sentences --

/**
 * Every sentence the payload carries is written here rather than in a
 * component, so that the qualifications travel with the data and a renderer
 * cannot drop one by forgetting it (ADR-0031 D-G).
 */
const SNAPSHOT_NOTE =
  'A snapshot of the record at the moment it was generated, not a live view. Anything recorded ' +
  'afterwards is not on this page; running the command again produces a newer one.';

const ACTOR_NOTE =
  'An actor is a display claim Continuity does not authenticate. Anything that can run the ' +
  'command can type any name, and the OS user boundary is the security model.';

const SIGNAL_AUTHORITY_NOTE =
  'A Signal is an ask. It carries no mutation authority, names no Case, and authorises nothing.';

const SIGNAL_DEDUPLICATION_NOTE =
  'Deduplication is by fingerprint: the same ask observed again records no new Signal, and an ' +
  'edited tracker item is the same ask.';

const EXTERNAL_IDENTITY_NOTE =
  'The provider’s immutable id. This is the identity, and the whole fingerprint.';

const EXTERNAL_MUTABILITY_NOTE =
  'The container and the display key are mutable display values. A rename or a renumber changes ' +
  'them and changes nothing else.';

const EXTERNAL_AUTHORITY_NOTE =
  'No external field is ever accepted scope. What a person typed is the Case’s outcome and its ' +
  'completion conditions, shown apart from this.';

const SOURCE_REVISION_NOTE =
  'The revision this Run recorded. It is shown as recorded and is not compared with the tree as ' +
  'it is now — no surface computes that sentence yet.';

const ISOLATION_NOTE =
  'A standalone clone: workspace isolation, and not a security boundary. The worker ran under the ' +
  'operator’s own OS user.';

const PUBLISH_MERGE_NOTE =
  'Continuity may not merge and did not. There is no code in it that could, and a boundary guard ' +
  'refuses one being written.';

const PUBLISH_REVIEW_NOTE = 'No human review is recorded.';

const PUBLISH_CONFIRMED_NOTE =
  'The remote reported the ref back. A push exiting 0 is a claim; the read-back is the ' +
  'observation.';

const PUBLISH_UNCONFIRMED_NOTE =
  'The provider did not confirm it. A push exiting 0 is a claim, and this Run has no observation ' +
  'behind it.';

/**
 * **Rule 7, amended: what the record says about undoing this effect**
 * (ADR-0063 D-2).
 *
 * The event schema already says it in its own words — _"It is never reversible:
 * Continuity does not delete a branch it published, and cleanup is the human's"_
 * — and `runs.ts` says it again beside the flag it sets. Neither reached a
 * person. This is that fact, composed where every other sentence the payload
 * carries is composed, so a renderer cannot drop it by forgetting.
 *
 * It is a **note beside the three rows and never a fourth row**, exactly as
 * `base_note` is for rule 17.
 */
const PUBLISH_IRREVERSIBLE_NOTE =
  'The record marks this effect irreversible. A ref the provider reported back is a fact on ' +
  'somebody else’s server: Continuity does not delete a branch it published, there is no code in ' +
  'it that could, and undoing it is the owner’s.';

/**
 * The other value, and it says less than it is tempting to say.
 *
 * `reversible` is `true` exactly when no ref was read back, and **that is a
 * statement about this record rather than about the provider**: a push that
 * exited 0 and was never read back leaves the branch's existence genuinely
 * unknown, which is the unsettled state a Run fails closed on and a continuation
 * settles. Rule 17's discipline applies unchanged — no surface here says what a
 * provider holds.
 */
const PUBLISH_REVERSIBLE_NOTE =
  'The record marks this effect reversible: no ref was read back, so this record holds no ' +
  'published branch. That is a statement about this record and not about the provider — a push ' +
  'that exited 0 and was never read back is the unsettled state a Run fails closed on, and ' +
  'nothing here says what a provider holds.';

/**
 * Why a publication is shown as one block rather than as three rows: the record
 * was written before a publish step carried its facts as facts (ADR-0050 D-G).
 * It is a fact about the record, and it is never a parse that failed.
 */
const PUBLISH_PREDATES_TYPED_FACTS = (version: string): string =>
  `This explanation was written at ${version}, before a publish step carried its facts as ` +
  'facts. What that version recorded is shown whole, exactly as it was recorded: the three ' +
  'rows are not reconstructed from it, because reading them back out of a sentence is what ' +
  'this contract stopped doing.';

/**
 * **The claim that used to be hand-written in a renderer** (ADR-0063 D-4).
 *
 * `RunsView.tsx` said _"Presentation never changes what was recorded."_ in its
 * own words, while `verbosity_changes_truth: false` sat on the payload unread —
 * the fact travelling, and the prose not made of it. It is composed here now,
 * with every other sentence the payload carries, for the reason ADR-0031 D-G
 * gives: a renderer cannot drop a qualification by forgetting it, and cannot
 * reintroduce a different one either.
 *
 * Its content is the operating contract's own: presentation verbosity and
 * capture policy are independent bounds, and neither changes required truth.
 */
const PRESENTATION_NOTE =
  'Presentation never changes what was recorded. Verbosity and capture policy are independent ' +
  'bounds: the level a reading is produced at changes what is shown, and never what the ledger ' +
  'holds.';

const PRODUCT_PROCEDURE_NOTE = 'Product-shipped: it came with this version of Continuity.';

const PROJECT_PROCEDURE_NOTE =
  'Consumer-owned: committed in this project and accepted by a human, who pinned its digest. It ' +
  'loads only while the file still matches.';

const PROJECT_BRIEF_NOTE =
  'Consumer-owned: committed in this project. A human read these exact bytes and pinned their ' +
  'digest, and the Brief loads only while the file still matches. What was accepted is the text a ' +
  'worker is given, and nothing about any work it describes.';

/**
 * The four reason codes, each in the product's own words (ADR-0033 D-E). They
 * travel in the payload because a surface that offers the choice must offer it
 * in those words, and because a component that invented them would be a second
 * product model. None is a default: the order is canonical, and a page that
 * pre-selected one would have removed the choice it pretends to offer.
 */
const DECISION_REASON_MEANINGS: Readonly<Record<DecisionReasonCode, string>> = {
  'reviewed-and-accepted': 'I read what this proposes, and I accept it as it stands.',
  'matches-observed-facts': 'What this proposes matches what I can see is true of the project.',
  'outcome-agreed': 'The outcome this names is the outcome I want, and the conditions are right.',
  'scope-confirmed': 'What this covers, and what it does not, is what I mean to authorise.',
};

const AWAITING_NOTE =
  'Derived from the record and the project’s own tree: how many things here name an act that is ' +
  'a person’s. It is a count over the lines the views below print, not a place of its own, and ' +
  'nothing here chooses what to do about any of it.';

/**
 * **How the Runs view groups, in the record's own terms** (ADR-0062 D-4).
 *
 * Until this increment the two groups were called _active_ and _finished_, the
 * empty state read _"No Run is active right now"_, and the disclosure held the
 * finished ones back _"from the ones still active"_. `execution === 'pending'`
 * supports none of that: it is `run.started` with no terminal event, and it is
 * the same record whether the Run's process is executing, was killed, or died —
 * which is why `recordInterruptedRuns` decides that question from the **run
 * lock** and never from the record.
 *
 * The sentences live here, with every other sentence the payload carries, for
 * the reason ADR-0031 D-G gives: a claim invented in a renderer travels with
 * nothing that could stop it being invented again.
 */
const RUN_GROUPING = {
  pending_label: 'Runs the record shows no ending for',
  pending_note:
    'A Run is here while the record holds its start and nothing that ended it — the execution ' +
    'its chip names pending. That record is the same whether the Run’s process is executing, ' +
    'was killed, or died: the ledger does not tell those apart, and nothing here guesses which. ' +
    'What is executing at this moment is not a question a record answers.',
  finished_label: 'Finished Runs',
  none_pending: 'Every Run in this record has a recorded ending, and they are below.',
} satisfies StudioRunGrouping;

/**
 * **The one thing this document reads from outside the record** (ADR-0062 D-5).
 *
 * The run lock is what the product itself asks when it needs to know whether a
 * Run is live: `recordInterruptedRuns` records a `pending` Run interrupted
 * exactly when no live holder has it. The page reads the same file, at one
 * moment, and reports what it read — never what it concludes.
 *
 * **Every sentence below is anchored to a moment**, because the fact can change
 * with no event in between; and none of them names a Run, because the lock does
 * not.
 *
 * The moment itself is `observed_at` beside them rather than interpolated into
 * them, for the same reason every other timestamp the page shows is a field: a
 * surface renders a moment in a reader's own terms, and a sentence carrying a
 * raw instant would also make two readings of one record differ in their prose
 * — which is the property `C04` proves they do not.
 */
const RUN_LOCK_SENTENCES = {
  none: 'No process held this project’s run lock when this reading was taken.',
  held: 'A process held this project’s run lock when this reading was taken.',
  stale:
    'This project’s run lock recorded a holder, and that process was not running when this ' +
    'reading was taken.',
} as const;

/**
 * Rule 10, amended, and the three cuts ADR-0062 D-10 makes, in the payload so
 * that no rendering can drop one.
 */
const RUN_LOCK_NOTE =
  'One reading, at the moment named, and nothing here watches it. The run lock names a process, ' +
  'a moment, a host and an operation — never a Run — so nothing on this page pairs it with one, ' +
  'and a live process is not proof that a Run’s own process survived: a pid can be reused after ' +
  'a crash. Reading this page records nothing and reclaims nothing.';

/**
 * The extra sentence a stale lock earns, and the honest half of D-5: the page
 * can see the state and cannot cure it. It names **no command**, because there
 * is none to name — the cure is a side effect of any write session, and
 * inventing an instruction for it would invent an act the product does not have.
 */
const RUN_LOCK_STALE_NOTE =
  'A Run the record shows no ending for, whose process is gone, is recorded interrupted by the ' +
  'next command that opens a write session. Reading is not one, so this state can outlive any ' +
  'number of page loads.';

/**
 * Rule 15: a replayed step is rendered as replayed, and a carried answer is
 * never rendered as re-verified.
 */
const REPLAYED_STEP_NOTE =
  'This step was not performed here: its answer was replayed from the Run named above, at the ' +
  'position it held there. No model was invoked for it. What checked the answer is this Run’s ' +
  'own Check, against the report this Run produced — a carried answer is never carried ' +
  'verification.';

/**
 * Amended in increment 34, when Run start entered on its fired trigger
 * (ADR-0057 D-B, D-C): until then this note ended "A Run is begun at a
 * terminal", full stop, and that stopped being true. It now travels only on
 * the run-start lines the page still may not offer, and says which those are.
 *
 * **A rule-14 doc comment attached to nothing stood above `REPLAYED_STEP_NOTE`
 * until 2026-08-04, and it is deleted rather than repaired** (ADR-0062). It
 * said a Run start is printed because "starting one is synchronous, takes
 * minutes, and would mean a request that holds long work" — both clauses false
 * since increment 34, where the 303 lands as soon as `run.started` is durable
 * and the Run proceeds in the serving process. It documented no declaration, so
 * there was nothing to keep current: what is true about a printed run-start
 * line is here and in {@link RUN_START_PUBLISHES_NOTE}, beside the lines that
 * carry it.
 */
const RUN_START_PRINTED_ONLY_NOTE =
  'This line is printed, never offered as a control. A Run is started from this page only ' +
  'where the record proposes its complete line and its Procedure loads to say the plan ' +
  'performs no provider write; this line is missing one of those, and the sentence beside it ' +
  'says which.';

/**
 * The heart of the increment-34 design (ADR-0057 D-C bound 1): a Run whose
 * plan publishes stays a typed line, and the reason is on the page. The
 * command holds the same bound by capability and refuses by name before any
 * lock; this is the derivation's half, so the page never offers what the
 * endpoint would refuse.
 */
const RUN_START_PUBLISHES_NOTE =
  'This line is printed, never offered as a control: the Run it starts would publish — its ' +
  'Procedure declares a publish step — and work that reaches a provider is begun at a ' +
  'terminal. Starting it from a browser would let a click initiate a provider write from a ' +
  'browser session, whose authentication story is exactly what the unfired publish-grant ' +
  'trigger demands. The judgment that authorised it is recorded; the work is typed.';

/**
 * The register a Case's intended Procedure is shown in (ADR-0060 D-B, rule 13).
 * It travels in the payload for the same reason every other qualification does:
 * a renderer cannot drop it by forgetting it.
 */
const INTENDED_PROCEDURE_NOTE =
  'What this Case’s committed proposal named as the Procedure its first Run should use — an ' +
  'intention its author wrote down, accepted with the Case, and never a binding. The Case has ' +
  'no Procedure: every Run binds its own, and once one has, that Run is what names the ' +
  'Procedure a next attempt uses. It is not digest-pinned; what pins a definition is the ' +
  'Decision that accepted it.';

/**
 * The sentence rule 13 makes load-bearing (ADR-0060 D-F): an intention that
 * names a publishing Procedure is still not a permission to publish. It travels
 * with the data so that the acceptance form cannot show the one without the
 * other.
 */
const INTENDED_PROCEDURE_NO_GRANT_NOTE =
  'Accepting this Case grants no publish. A permission to reach outside this machine is a ' +
  'separate, deliberate `case accept --may-publish` at a terminal, and nothing on this page ' +
  'can give one — naming a Procedure that publishes changes none of that.';

/** The sentence a run-start control travels with: work, under a Decision already recorded. */
const RUN_START_OFFERED_NOTE =
  'One control starts it here, in the serving process: starting a Run records run.started, ' +
  'which is work, not judgment — it runs under the Decision already recorded for this Case, ' +
  'and nothing on this page grants anything. Its plan performs no provider write; the server ' +
  're-derives that freshly, and everything the command refuses, it still refuses.';

/**
 * The four sentences a Case's **first** Run line can carry (ADR-0060 D-D).
 *
 * The line is complete, and the act is offered, exactly when the Case names an
 * `intended_procedure`, that Procedure resolves here and is accepted at that
 * exact version, and its definition declares no publish step. Each of the other
 * three states gets its own sentence, because "this line is a template" without
 * saying **why** is what makes a person go and read a file to find out.
 *
 * **None of them predicts what somebody else's system would do**, and none of
 * them predicts what this one would do either: each says what was read.
 */
const FIRST_RUN_NOTES = {
  /**
   * The sentence that was already here, kept: the record names no Procedure,
   * so there is nothing to propose and the line is a template.
   */
  none:
    'Starting a Run names a Procedure, and the record does not name which — no Run of this ' +
    'Case has chosen one yet, and its committed proposal named none. Choose it yourself; this ' +
    'line is a template, not a command to copy.',

  /**
   * The register of `readStudioRunStart`'s own "does not load here" refusal,
   * which is the sentence the endpoint answers with for the same state.
   */
  unresolvable: (ref: string): string =>
    `This Case's committed proposal named ${ref} as the Procedure its first Run should use, ` +
    `and ${ref} does not load here — it is not in this project at this revision, so nothing ` +
    'can be bound to it. What the record holds is the author’s intention, and an intention is ' +
    'never repaired: the line stays a template until the Procedure is here.',

  /**
   * The file is in the tree and its authority is not. A definition has **no
   * authority by presence** (ADR-0025 D-B), so accepting it is a person's act
   * and this sentence says so rather than offering to do it here.
   */
  unaccepted: (ref: string): string =>
    `This Case's committed proposal named ${ref} as the Procedure its first Run should use. ` +
    'The project commits that definition and no Decision has accepted it at that version, so ' +
    'a Run bound to it would refuse. Accepting it is yours, and this record proposes that act ' +
    'separately.',

  /**
   * The intention resolves and the plan it names publishes. The reason lives
   * in {@link RUN_START_PUBLISHES_NOTE}, unchanged and reused verbatim — one
   * sentence for one property, wherever that property holds.
   */
  publishes: (ref: string): string =>
    `This Case's committed proposal named ${ref} as the Procedure its first Run should use, ` +
    'and that Procedure declares a publish step. The line is printed rather than offered, and ' +
    'the sentence beside it says why.',

  /** The intention was read, it resolves, it is accepted, and its plan publishes nothing. */
  offered: (ref: string): string =>
    `A first Run, bound to ${ref} — the Procedure this Case's committed proposal named, read ` +
    'as an intention its author wrote down and a person accepted with the Case. It runs under ' +
    `the Decision already recorded for this Case; nothing here grants anything new. ${
      RUN_START_OFFERED_NOTE
    }`,
} as const;

// ---------------------------------------------- what the record proposes --

/**
 * The sentences the four proposal derivations carry (ADR-0055 D-D clause 1).
 * Written here, once, for the same reason every other sentence is: the
 * qualifications travel with the data, and a renderer cannot drop one by
 * forgetting it. Rules 13 and 14 govern them; rule 18 governs the Profile's.
 */
const PROCEDURE_PROPOSAL_NOTE =
  'Accepting records the human-floor Decision and pins the digest of exactly these bytes; the ' +
  'definition loads only while the file still matches what was reviewed. The reason code is ' +
  'yours to choose from the four the CLI lists.';

const BRIEF_PROPOSAL_NOTE =
  'Accepting records that a person read these exact bytes, and pins their digest. A Brief is ' +
  'the only free text a delegated worker is given, and it grants no authority — the declared ' +
  'Checks decide what a delegated Run proves. The reason code is yours to choose from the four ' +
  'the CLI lists.';

/**
 * Its second sentence gained a citation on 2026-08-04 and not a correction: it
 * was true when it was written and it is decided now. "Stay work at a terminal"
 * is ADR-0061 D-2's ruling — the typed values refused permanently with no
 * trigger, the closed-set selections cut with one that has not fired — rather
 * than a fact about what this surface happens not to offer.
 */
const PROFILE_PROPOSAL_NOTE =
  'Accepting records a new Profile version whose event supersedes the accepted one by id — ' +
  'never a rewrite, and the earlier acceptance stays in the ledger. This surface accepts the ' +
  'proposal as proposed: choosing a test script, binding a command and reviewing command bounds ' +
  'stay work at a terminal. The reason code is yours to choose from the four the CLI lists.';

/**
 * **A rescan that refused** (ADR-0061 D-7). Rule 14's sentence for the one line
 * on this page that is a template because a *selection* is missing rather than
 * an identity: the script to rebind to is a choice this page never originates.
 *
 * It deliberately carries **no** rule-18 register sentence. A refused scan
 * produced no diff to sort into registers, which is why `profileRegisterLines`
 * returns nothing for one; a page that invented a register sentence here would
 * be describing a diff nobody computed.
 */
const PROFILE_DRIFT_NOTE =
  'The rescan re-applies the selections the acceptance recorded, so this refusal arrived with ' +
  'nobody typing anything: what the accepted Profile binds, this project no longer declares. ' +
  'Rebind to a script the declaration does declare and accept the change, or restore the script ' +
  'the accepted Profile binds. Until one of those happens, a Run of any Procedure naming that ' +
  'binding runs a command this project no longer declares. This line is a template, not a ' +
  'command to copy.';

/** Rule 14: why it is a line and not a control, and it is the increment's own proof. */
const PROFILE_DRIFT_PRINTED_ONLY_NOTE =
  'The blank in that line is a binding selection, and this page cannot fill it in either mode. ' +
  'A control here would be this page choosing what a Run executes, and the record proposes no ' +
  'such act: it proposes an acceptance, never a rebinding. The name goes in at a terminal, by ' +
  'the person who knows which script the work belongs in.';

/** Rule 18: which register moved, and what accepting it does. */
const PROFILE_REGISTER_NOTE =
  'A changed fact changes the record and does not change what Continuity runs. A changed ' +
  'binding changes what every accepted Procedure naming it will execute at the next Run, and ' +
  'no Procedure is re-accepted.';

const CASE_PROPOSAL_NOTE =
  'Opening copies the proposal into the ledger and records no Decision — opening is ' +
  'authorship, not acceptance, and the opened Case awaits its own acceptance like every other. ' +
  'The Signal the Case answers is yours to choose from the record’s open Signals; the line ' +
  'names the oldest.';

const CASE_PROPOSAL_NO_SIGNAL_NOTE =
  'Opening a Case names the Signal it answers, and this record holds no open Signal — every ' +
  'recorded Signal is already named by a Case. Submit the ask as a Signal first; this line is ' +
  'a template, not a command to copy.';

/**
 * Recording a committed Signal envelope (ADR-0056 D-B): the one line whose act
 * records no Decision and no acceptance — capture is not judgment. The
 * sentence says so, and says what the Signal enters as.
 */
const SIGNAL_PROPOSAL_NOTE =
  'Recording submits the committed envelope through the same validated ingress the CLI uses, ' +
  'and records no Decision: capture is not judgment. The Signal enters validated, deduplicated ' +
  'by fingerprint, and with no authority — it is an ask, it names no Case, and it authorises ' +
  'nothing.';

// ------------------------------------------------------------- the composer --

export interface StudioSnapshotInputs {
  readonly generatedAt: string;
  readonly continuityVersion: string;
  /**
   * How many accepted **events** the reading this document was composed from
   * replayed (ADR-0043 D-D). The accepted **transitions** that appended them are
   * a different and smaller number, which the session also carries and which no
   * surface renders — a count nothing shows would be a dormant field.
   */
  readonly eventCount: number;
  readonly profile: ProjectProfile;
  /** The digest the acceptance Decision pinned, as the ledger recorded it. */
  readonly profileDigest: string;
  readonly signals: readonly ListedSignal[];
  readonly cases: readonly ListedCase[];
  readonly runs: readonly ListedRun[];
  readonly acceptedBriefs: readonly ListedBrief[];
  /** `inspectSignal` results, in the order of `signals`. Typed from birth (ADR-0055 D-B). */
  readonly inspectedSignals: readonly SignalInspection[];
  /** `inspectCase` results, in the order of `cases`. Typed from birth (ADR-0055 D-B). */
  readonly inspectedCases: readonly CaseInspection[];
  /** `explainRun` results, in the order of `runs`. */
  readonly explainedRuns: readonly DecodedRunExplanation[];
  /**
   * **What a continuation would carry for each Run, or why there would be
   * nothing to continue** — keyed by Run id, and decided by `resume-plan.ts`
   * (ADR-0050 D-H).
   *
   * It replaces the two inputs increments 26 and `C09` added — a list of
   * declared executor **names**, and a set of Runs holding a restorable
   * candidate — because both were halves of a question this now answers whole.
   * Rule 15 forbids offering a resumption the command would refuse; the page and
   * the command run the same code, so it cannot.
   */
  readonly resumeReadiness: ReadonlyMap<string, ResumeReadiness>;
  /**
   * Every Procedure this reading resolved, keyed `id@version`: each Run's, and
   * each Procedure a Case's own proposal named for its first Run. `null` means
   * the definition **does not load here**, which is a fact about the project
   * and not an error (ADR-0034 D-L); an absent key means nothing asked.
   *
   * It carried only a `publishes` boolean until increment 37, which was
   * everything the run-start bound needed (ADR-0057 D-C) and not enough for the
   * shown-whole rule (ADR-0060 D-F): a Case's intended Procedure is rendered
   * with its steps and its `mutating`, so the definition itself is the input
   * and the publish answer is derived from it here, in one place, rather than
   * carried beside it as a second fact that could disagree.
   */
  readonly procedureDefinitions: ReadonlyMap<string, ProcedureDefinition | null>;
  /**
   * The committed artefacts the record may propose acts over (ADR-0055 D-D
   * clause 1; ADR-0056 D-B), read from the project's own tree behind the
   * artifacts port.
   */
  readonly committedProcedures: readonly CommittedProcedureArtifact[];
  readonly committedBriefs: readonly CommittedBriefArtifact[];
  readonly committedCaseProposals: readonly CommittedCaseProposalArtifact[];
  readonly committedSignalEnvelopes: readonly CommittedSignalEnvelopeArtifact[];
  /**
   * The pending Profile proposal the deterministic rescan derives, or `null`
   * when the rescan proposes no change — and, since increment 38, the third
   * state the derivation used to collapse into that same `null`: a scan that
   * **refused**, carrying the refusal a person must resolve (ADR-0061 D-6).
   */
  readonly profileRescan: StudioProfileRescanState;
  /** `id@version` keys the ledger has accepted, so a proposal never re-proposes one. */
  readonly acceptedProcedures: ReadonlyMap<string, AcceptedProcedureFacts>;
  readonly acceptedBriefKeys: readonly string[];
  /**
   * What one reading of this project's run lock came to, and when it was taken
   * (ADR-0062 D-5).
   *
   * It is an input rather than something the composer reads, for the reason
   * every other input is: {@link composeStudioSnapshot} has no ports in it and
   * can therefore reach no file by construction. Here that matters more than
   * usual — this is the one input whose value is not a function of the record.
   */
  readonly runLock: StudioRunLockReading;
}

/** One `LockPort.inspect` answer, with the moment the reading was taken. */
export interface StudioRunLockReading {
  readonly observedAt: string;
  /** Exactly what `inspect()` returned: `null`, or a holder and whether it is alive. */
  readonly inspected: { readonly holder: LockHolder; readonly alive: boolean } | null;
}

/**
 * What the ledger's acceptance of a Procedure recorded, keyed `id@version`.
 *
 * It was a list of **keys** until increment 37, because the only question
 * anybody asked of it was whether an artefact had been accepted at all — a
 * proposal is not proposed again once it has been. A Case's intended Procedure
 * asks a second question (ADR-0060 D-F): **which Decision** accepted it, so a
 * person deciding the Case can see the authority the pairing rests on. One
 * input answers both rather than two inputs carrying the same fact at
 * different resolutions.
 */
export interface AcceptedProcedureFacts {
  readonly decisionId: string;
  readonly acceptedAt: string;
}

/** What the rescan preview derived, reduced to what the composer needs. */
export interface StudioProfileRescanInput {
  readonly proposal: ProjectProfileProposal;
  /** Digest of the proposed document — the identity an act echoes. */
  readonly proposalDigest: string;
  /** The same summary an acceptance Decision would record. */
  readonly changeSummary: string;
}

/**
 * The pure half. No ports, no clock, no filesystem: everything it knows, it was
 * handed. The same inputs produce the same document, which is what makes the
 * page reproducible from the record.
 */
export function composeStudioSnapshot(inputs: StudioSnapshotInputs): StudioSnapshot {
  const caseTitles = new Map(inputs.cases.map((entry) => [entry.caseId, entry.title]));
  const inspectedCaseById = new Map(inputs.inspectedCases.map((record) => [record.caseId, record]));

  // A grant is spent by an observation, so the Run that spent it is the Run
  // whose push the provider confirmed. That is structure, never a parse of the
  // rendered publish text (rule 6).
  const publishConfirmedRunIds = new Set<string>();
  for (const record of inputs.inspectedCases) {
    const spent = record.publishGrant?.spentByRunId ?? null;
    if (spent) publishConfirmedRunIds.add(spent);
  }

  const runs = inputs.runs.flatMap((listed, index) => {
    const explanation = inputs.explainedRuns[index];
    // A Run with no explanation beside it is a caller error, not a page state:
    // the two lists are built from one another. It is dropped rather than
    // rendered from an empty object, which is what the untyped composer did.
    if (!explanation) return [];
    return [
      composeRun(
        listed,
        explanation,
        caseTitles,
        publishConfirmedRunIds,
        inputs.resumeReadiness.get(listed.runId) ?? {
          can: false,
          why: 'This page did not resolve whether it can be continued.',
        },
        inputs.procedureDefinitions,
      ),
    ];
  });
  const runsByCase = new Map<string, StudioRun[]>();
  for (const run of runs) {
    const bucket = runsByCase.get(run.case_id);
    if (bucket) bucket.push(run);
    else runsByCase.set(run.case_id, [run]);
  }

  // A Case with no inspection beside it is a caller error, not a page state:
  // the two lists are built from one another. It is dropped rather than
  // rendered from an empty object, which is what the untyped composer did.
  const cases = inputs.cases.flatMap((listed) => {
    const inspected = inspectedCaseById.get(listed.caseId);
    if (!inspected) return [];
    return [
      composeCase(
        listed,
        inspected,
        runsByCase.get(listed.caseId),
        inputs.procedureDefinitions,
        readIntendedProcedure(inputs, inspected.intendedProcedure ?? null),
      ),
    ];
  });

  const proposals = composeProposals(inputs);

  // One derived fact, from the derivation the views already use (D-L,
  // ADR-0055 D-D). A surface that can act must not hide what it can act on;
  // making it a destination would be the first step of the catalog's
  // information architecture, and that stays cut with its trigger unchanged.
  const awaitingCount =
    cases.filter((entry) => entry.next_command !== null).length +
    runs.filter((run) => run.next_command !== null).length +
    proposals.procedures.length +
    proposals.briefs.length +
    (proposals.profile === null ? 0 : 1) +
    // A refused rescan proposes no act and is still something awaiting a person
    // — at a terminal, which is where the line says to go. The count's own
    // sentence says it counts "how many things here name an act that is a
    // person's", and this names one; the Case-proposal line with no open Signal
    // has been counted on exactly that reading since increment 32.
    (proposals.profile_drift === null ? 0 : 1) +
    proposals.cases.length +
    proposals.signals.length;

  return {
    snapshot: {
      generated_at: inputs.generatedAt,
      continuity_version: inputs.continuityVersion,
      event_count: inputs.eventCount,
      refresh_command: 'continuity studio',
      snapshot_note: SNAPSHOT_NOTE,
      actor_note: ACTOR_NOTE,
      awaiting_count: awaitingCount,
      awaiting_note: AWAITING_NOTE,
      run_grouping: RUN_GROUPING,
      run_lock: composeRunLock(inputs.runLock),
      decision_reasons: DECISION_REASON_CODES.map((code) => ({
        code,
        meaning: DECISION_REASON_MEANINGS[code],
      })),
    },
    project: composeProject(
      inputs.profile,
      inputs.profileDigest,
      inputs.inspectedCases,
      inputs.acceptedBriefs,
    ),
    // A Signal with no inspection beside it is dropped on the same rule as a
    // Run with no explanation: the lists are built from one another.
    signals: inputs.signals.flatMap((listed, index) => {
      const inspected = inputs.inspectedSignals[index];
      return inspected ? [composeSignal(listed, inspected)] : [];
    }),
    cases,
    runs,
    proposals,
  };
}

/**
 * One `inspect()` answer, rendered into the three states and their sentences
 * (ADR-0062 D-5).
 *
 * Nothing here decides anything: each branch says what was read and when, and
 * the qualifications are appended rather than chosen between, so a rendering
 * that showed only `what` would still be showing a fact and not a verdict.
 */
function composeRunLock(reading: StudioRunLockReading): StudioRunLock {
  if (!reading.inspected) {
    return {
      state: 'none',
      holder: null,
      observed_at: reading.observedAt,
      what: RUN_LOCK_SENTENCES.none,
      note: RUN_LOCK_NOTE,
    };
  }
  const { holder, alive } = reading.inspected;
  return {
    state: alive ? 'held' : 'stale',
    holder: {
      pid: holder.pid,
      taken_at: holder.startedAt,
      command: holder.command,
      host: holder.host,
    },
    observed_at: reading.observedAt,
    what: alive ? RUN_LOCK_SENTENCES.held : RUN_LOCK_SENTENCES.stale,
    note: alive ? RUN_LOCK_NOTE : `${RUN_LOCK_NOTE} ${RUN_LOCK_STALE_NOTE}`,
  };
}

// ------------------------------------------------ the proposal derivations --

/**
 * What the four proposal derivations read. {@link StudioSnapshotInputs}
 * carries every field structurally, so the page's composer and the served
 * endpoints' preflight ask one function.
 */
export interface StudioProposalInputs {
  readonly signals: readonly ListedSignal[];
  readonly inspectedCases: readonly CaseInspection[];
  readonly committedProcedures: readonly CommittedProcedureArtifact[];
  readonly committedBriefs: readonly CommittedBriefArtifact[];
  readonly committedCaseProposals: readonly CommittedCaseProposalArtifact[];
  readonly committedSignalEnvelopes: readonly CommittedSignalEnvelopeArtifact[];
  readonly profileRescan: StudioProfileRescanState;
  readonly acceptedProcedures: ReadonlyMap<string, AcceptedProcedureFacts>;
  readonly acceptedBriefKeys: readonly string[];
  /**
   * The same map {@link StudioSnapshotInputs} carries, for the same reason: a
   * committed Case proposal that names the Procedure its first Run should use
   * shows it **whole**, because opening copies it into the ledger and this
   * panel's own caption promises what opening copies (ADR-0060 D-F).
   */
  readonly procedureDefinitions: ReadonlyMap<string, ProcedureDefinition | null>;
}

/**
 * The record proposes (ADR-0055 D-D clause 1): four derivations, each reading
 * a file a person committed or a record the runtime wrote, deterministically.
 * No derivation invents work. An artefact the ledger has already accepted is
 * not proposed again — a supersession is never a proposal — and a committed
 * Case proposal the ledger has already opened proposes nothing.
 */
function composeProposals(inputs: StudioProposalInputs): StudioProposals {
  const acceptedProcedures = inputs.acceptedProcedures;
  const acceptedBriefs = new Set(inputs.acceptedBriefKeys);

  const procedures: StudioProcedureProposal[] = inputs.committedProcedures
    .filter(
      (artifact) =>
        !acceptedProcedures.has(
          reviewedArtifactKey(artifact.definition.procedureId, artifact.definition.version),
        ),
    )
    .map((artifact) => ({
      id: artifact.definition.procedureId,
      version: artifact.definition.version,
      digest: artifact.digest,
      location: artifact.location,
      title: artifact.definition.title,
      mutating: artifact.definition.mutating,
      steps: artifact.definition.steps.map((step) => ({
        step_id: step.stepId,
        title: step.title,
        executor: step.executor,
        check_ref: step.executor === 'check' ? `${step.checkId}@${step.checkVersion}` : null,
      })),
      next_command: {
        what:
          `This project commits Procedure ${artifact.definition.procedureId}@` +
          `${artifact.definition.version} and the ledger records no acceptance of it. It does ` +
          'not load until a person accepts it.',
        command: `continuity procedure accept ${artifact.location} --reason reviewed-and-accepted`,
        complete: true,
        note: PROCEDURE_PROPOSAL_NOTE,
        act: 'procedure-acceptance',
        printed_only_note: null,
      },
    }));

  const briefs: StudioBriefProposal[] = inputs.committedBriefs
    .filter(
      (artifact) => !acceptedBriefs.has(reviewedArtifactKey(artifact.briefId, artifact.version)),
    )
    .map((artifact) => ({
      id: artifact.briefId,
      version: artifact.version,
      digest: artifact.digest,
      bytes: artifact.bytes,
      location: artifact.location,
      text: artifact.text,
      next_command: {
        what:
          `This project commits Brief ${artifact.briefId}@${artifact.version} and the ledger ` +
          'records no acceptance of it. A delegation step does not load it until a person ' +
          'accepts it.',
        command: `continuity brief accept ${artifact.location} --reason reviewed-and-accepted`,
        complete: true,
        note: BRIEF_PROPOSAL_NOTE,
        act: 'brief-acceptance',
        printed_only_note: null,
      },
    }));

  const rescan = inputs.profileRescan;
  const profile: StudioProfileProposal | null =
    rescan.kind === 'proposes'
      ? {
          proposal_digest: rescan.proposalDigest,
          change_summary: rescan.changeSummary,
          register_note: PROFILE_REGISTER_NOTE,
          facts: composeFacts(rescan.proposal.facts),
          commands: composeCommands(rescan.proposal.commands),
          next_command: {
            what: 'A rescan of this project proposes changes against the accepted Project Profile.',
            command: 'continuity init --accept --reason reviewed-and-accepted',
            complete: true,
            note: PROFILE_PROPOSAL_NOTE,
            act: 'profile-acceptance',
            printed_only_note: null,
          },
        }
      : null;

  // **The other outcome of the same derivation** (ADR-0061 D-7): the scan
  // refused, and the refusal is the diff. It carries no register sentence —
  // `profileRegisterLines` returns nothing on a refusal because there is no
  // diff to sort, and this reuses that decision rather than restating it — and
  // its line is a template whose blank a browser may not fill.
  const profileDrift: StudioProfileDrift | null =
    rescan.kind === 'refused'
      ? {
          refusal: rescan.refusal,
          next_command: {
            what:
              'A rescan of this project produced no proposal: the deterministic scan refused, ' +
              'and that refusal is the diff. The accepted Project Profile still loads — its ' +
              'bytes still hash to the digest its acceptance pinned — and what has moved is ' +
              'this project’s own declaration.',
            command: 'continuity init --accept --reason <reason-code> --test-script <name>',
            complete: false,
            note: PROFILE_DRIFT_NOTE,
            act: null,
            printed_only_note: PROFILE_DRIFT_PRINTED_ONLY_NOTE,
          },
        }
      : null;

  // A committed envelope whose fingerprint the replayed ledger has not
  // captured proposes its own recording (ADR-0056 D-B). One whose fingerprint
  // is already captured is the same ask, already recorded — deduplication is
  // by fingerprint — and the derivation invents no work for it.
  const capturedFingerprints = new Set(inputs.signals.map((signal) => signal.fingerprint));
  const signalEnvelopes: StudioSignalEnvelopeProposal[] = inputs.committedSignalEnvelopes
    .filter((artifact) => !capturedFingerprints.has(artifact.fingerprint))
    .map((artifact) => ({
      digest: artifact.digest,
      location: artifact.location,
      summary: artifact.summary,
      source: artifact.source,
      subject: artifact.subject,
      type: artifact.type,
      fingerprint: artifact.fingerprint,
      next_command: {
        what:
          `This project commits a Signal envelope — “${artifact.summary}” — whose fingerprint ` +
          'the ledger has not captured. An ask is recorded before any Case can answer it.',
        command: `continuity signal submit ${artifact.location}`,
        complete: true,
        note: SIGNAL_PROPOSAL_NOTE,
        act: 'signal-recording',
        printed_only_note: null,
      },
    }));

  // The record's own open Signals: recorded, and not yet named by any Case.
  const answered = new Set(inputs.inspectedCases.flatMap((record) => [...record.signalIds]));
  const openSignals: StudioOpenSignal[] = inputs.signals
    .filter((signal) => !answered.has(signal.signalId))
    .map((signal) => ({
      signal_id: signal.signalId,
      summary: signal.summary,
      received_at: signal.receivedAt,
    }));
  const oldestOpen = openSignals[0] ?? null;

  // A committed proposal the ledger has opened is recognised by content: the
  // proposal is copied into the ledger verbatim at `case.opened`, so a Case
  // whose title, intended outcome and completion conditions equal the
  // document's is the document, opened. There is nothing else to compare —
  // a proposal is deliberately not digest-pinned (ADR-0014).
  const openedContents = new Set(
    inputs.inspectedCases.map((record) =>
      canonicalJson(
        toRecord({
          title: record.title,
          intendedOutcome: record.intendedOutcome,
          completionConditions: record.completionConditions,
        }),
      ),
    ),
  );
  const cases: StudioCaseProposal[] = inputs.committedCaseProposals
    .filter(
      (artifact) =>
        !openedContents.has(
          canonicalJson(
            toRecord({
              title: artifact.proposal.title,
              intendedOutcome: artifact.proposal.intendedOutcome,
              completionConditions: artifact.proposal.completionConditions,
            }),
          ),
        ),
    )
    .map((artifact) => ({
      digest: artifact.digest,
      location: artifact.location,
      title: artifact.proposal.title,
      intended_outcome: artifact.proposal.intendedOutcome,
      // Shown whole, because **opening copies it into the ledger** and this
      // panel's caption promises exactly what opening copies (ADR-0060 D-F).
      intended_procedure: readIntendedProcedure(inputs, artifact.proposal.intendedProcedure ?? null)
        .shown,
      completion_conditions: artifact.proposal.completionConditions.map((condition) => ({
        id: condition.conditionId,
        statement: condition.statement,
        check_ids: condition.checks.map((check) => check.checkId),
      })),
      next_command: {
        what: `This project commits a Case proposal — “${artifact.proposal.title}” — that the ledger has not opened.`,
        command: `continuity case open --from ${artifact.location} --from-signal ${oldestOpen?.signal_id ?? '<signal-id>'}`,
        // Complete exactly when the record itself holds a Signal the Case
        // could answer; with none, the line is a template naming what is
        // missing, and it is never an act (F5, ADR-0033 D-E).
        complete: oldestOpen !== null,
        note: oldestOpen === null ? CASE_PROPOSAL_NO_SIGNAL_NOTE : CASE_PROPOSAL_NOTE,
        act: oldestOpen === null ? null : 'case-opening',
        printed_only_note: null,
      },
    }));

  return {
    procedures,
    briefs,
    profile,
    profile_drift: profileDrift,
    cases,
    signals: signalEnvelopes,
    open_signals: openSignals,
  };
}

/** One rendering for a command set, shared by the Profile and its proposal. */
function composeCommands(commands: Readonly<Record<string, CommandSpec>>): StudioCommand[] {
  return Object.entries(commands).map(([name, spec]) => ({
    name,
    argv: [...spec.argv],
    timeout_ms: spec.timeoutMs,
    max_output_bytes: spec.maxOutputBytes,
    env_allowlist: [...spec.envAllowlist],
    role: name === 'test' ? 'test' : 'bound',
    ...(spec.workerModel === undefined
      ? {}
      : {
          worker_model: {
            catalog_id: spec.workerModel.selection.catalogId,
            effort: spec.workerModel.selection.effort,
            justification: spec.workerModel.justification,
          },
        }),
  }));
}

/** One rendering for a fact list, shared by the Profile and its proposal. */
function composeFacts(facts: readonly ProjectFact[]): StudioFact[] {
  return facts.map((fact) => ({
    fact_id: fact.factId,
    kind: fact.kind,
    value: fact.value,
    source: fact.source,
    confidence: fact.confidence,
    method: fact.method,
  }));
}

function composeProject(
  profile: ProjectProfile,
  profileDigest: string,
  inspectedCases: readonly CaseInspection[],
  acceptedBriefs: readonly ListedBrief[],
): StudioProject {
  const commands = composeCommands(profile.commands);
  const facts = composeFacts(profile.facts);

  // Every Procedure a Run of some Case was bound to, with where its authority
  // came from. `inspectCase` already resolves provenance and the acceptance
  // Decision; this only unions them.
  const procedures = new Map<string, StudioProcedure>();
  for (const record of inspectedCases) {
    for (const entry of record.procedures) {
      procedures.set(`${entry.id}@${entry.version}`, {
        id: entry.id,
        version: entry.version,
        digest: entry.digest,
        provenance: entry.provenance,
        provenance_note:
          entry.provenance === 'project' ? PROJECT_PROCEDURE_NOTE : PRODUCT_PROCEDURE_NOTE,
        accepted_at: entry.acceptedAt,
        acceptance_decision_id: entry.acceptanceDecisionId,
      });
    }
  }

  return {
    project_name: profile.projectName,
    mode: profile.mode,
    profile_id: profile.profileId,
    profile_digest: profileDigest,
    accepted_at: profile.acceptedAt,
    accepted_by: profile.acceptedBy,
    decision_id: profile.decisionId,
    facts,
    commands,
    procedures: [...procedures.values()].sort((left, right) =>
      `${left.id}@${left.version}` < `${right.id}@${right.version}` ? -1 : 1,
    ),
    briefs: acceptedBriefs
      .map((brief) => ({
        id: brief.briefId,
        version: brief.version,
        provenance: brief.provenance,
        provenance_note: PROJECT_BRIEF_NOTE,
        digest: brief.digest,
        bytes: brief.bytes,
        accepted_at: brief.acceptedAt,
        acceptance_decision_id: brief.decisionId,
      }))
      .sort((left, right) =>
        `${left.id}@${left.version}` < `${right.id}@${right.version}` ? -1 : 1,
      ),
  };
}

function composeSignal(listed: ListedSignal, inspected: SignalInspection): StudioSignal {
  const reference = inspected.externalRef;
  const external: StudioExternalRef | null = reference
    ? {
        provider: reference.provider,
        item_id: reference.itemId,
        container: reference.container,
        display_key: reference.displayKey,
        url: reference.url,
        identity_note: EXTERNAL_IDENTITY_NOTE,
        mutability_note: EXTERNAL_MUTABILITY_NOTE,
        authority_note: EXTERNAL_AUTHORITY_NOTE,
      }
    : null;

  return {
    signal_id: listed.signalId,
    type: listed.type,
    source: inspected.source,
    subject: inspected.subject,
    summary: listed.summary,
    received_at: listed.receivedAt,
    fingerprint: listed.fingerprint,
    external_ref: external,
    authority_note: SIGNAL_AUTHORITY_NOTE,
    deduplication_note: SIGNAL_DEDUPLICATION_NOTE,
  };
}

function composeCase(
  listed: ListedCase,
  inspected: CaseInspection,
  runs: readonly StudioRun[] | undefined,
  procedureDefinitions: ReadonlyMap<string, ProcedureDefinition | null>,
  firstRun: FirstRunInputs,
): StudioCase {
  const conditions: StudioCompletionCondition[] = inspected.completionConditions.map(
    (condition) => ({
      id: condition.conditionId,
      statement: condition.statement,
      check_ids: condition.checks.map((check) => check.checkId),
    }),
  );

  const grantRecord = inspected.publishGrant;
  const grant: StudioPublishGrant | null = grantRecord
    ? {
        decision_id: grantRecord.decisionId,
        provider: grantRecord.provider,
        container: grantRecord.container,
        scope_entry: grantRecord.scopeEntry,
        permits: grantRecord.permits,
        standing: grantRecord.spentByRunId === null ? 'standing' : 'spent',
        standing_detail: grantRecord.standing,
        spent_by_run_id: grantRecord.spentByRunId,
      }
    : null;

  // The Decisions this snapshot can show in full are those a Run cited: the
  // run explanation carries the whole Decision, and nothing else here does.
  const decisions = new Map<string, StudioDecision>();
  for (const run of runs ?? []) decisions.set(run.decision.decision_id, run.decision);

  return {
    case_id: listed.caseId,
    title: listed.title,
    intended_outcome: inspected.intendedOutcome,
    // Shown whole beside the conditions, because the acceptance form opens
    // both and the target of a choice is on the screen when it is made
    // (ADR-0060 D-F, wording rule 13).
    intended_procedure: firstRun.shown,
    acceptance: listed.acceptance,
    lifecycle: listed.lifecycle,
    created_at: listed.createdAt,
    created_by: inspected.createdBy,
    signal_ids: [...inspected.signalIds],
    run_ids: [...listed.runIds],
    decision_ids: [...inspected.decisionIds],
    completion_conditions: conditions,
    completion: inspected.completion
      ? { at: inspected.completion.at, verified_by: [...inspected.completion.verifiedBy] }
      : null,
    attention: inspected.attention
      ? {
          run_id: inspected.attention.runId,
          at: inspected.attention.at,
          reason_code: inspected.attention.reasonCode,
          summary: inspected.attention.summary,
        }
      : null,
    publish_grant: grant,
    decisions: [...decisions.values()],
    next_command: caseNextCommand(listed, runs ?? [], procedureDefinitions, firstRun),
  };
}

/**
 * What a person would type next, if the record shows something awaiting them
 * (ADR-0031 D-H). The page proposes; the person authorizes, at a terminal.
 *
 * `complete` is increment 18's finding F5 made checkable: a line is marked
 * complete only when it reproduces **every** input that shaped what it acts on.
 * A Case accepted but never run does not name a Procedure anywhere in the
 * record, so the line that would start one is marked incomplete and says which
 * choice is missing — printing it as if it were runnable is exactly the defect
 * F5 named.
 *
 * `act` is the second half of the same discipline, added in increment 25
 * (ADR-0033 D-E, D-F). It names the one act a surface with controls may perform
 * for this line, and it is `null` everywhere else — so the write surface is
 * derived from the record rather than chosen by a renderer, and a browser can
 * only send an act the record itself already proposed.
 */
/**
 * **The one place an act is decided** (ADR-0043 D-B).
 *
 * The page's printed line and the served endpoint's own authority preflight
 * both read this function, so a surface cannot offer an act the endpoint would
 * refuse and the endpoint cannot refuse one the page offered. Before `C04` the
 * two agreed because two pieces of code tested the same field.
 *
 * A Case awaiting its acceptance is the only state that names one, and adding a
 * second act is a product decision with its own increment (ADR-0033 D-F).
 */
export function caseAct(listed: ListedCase): StudioActKind | null {
  return listed.acceptance === 'proposed' ? 'case-acceptance' : null;
}

/**
 * What the record knows about a Case's **intended** Procedure (ADR-0060 D-D).
 *
 * Three readings, each already gathered for another derivation, asked of one
 * ref: does it load here, does the project commit it, and has the ledger
 * accepted it. They are what lets the printed sentence say **which** of the
 * four states the line is in, rather than saying only that it is a template.
 */
export interface FirstRunInputs {
  /** The Case's own `intended_procedure`, as the ledger recorded it, or `null`. */
  readonly intended: { readonly id: string; readonly version: string } | null;
  /** Whether the intended Procedure declares a publish step; absent means it does not load. */
  readonly publishes: boolean | undefined;
  /** Whether the project's own tree commits a definition at that exact id and version. */
  readonly committed: boolean;
  /** Whether the ledger holds an acceptance at that exact id and version. */
  readonly accepted: boolean;
  /** The whole target, for the panel and the acceptance form (D-F). `null` when none is named. */
  readonly shown: StudioIntendedProcedure | null;
}

/**
 * Whether a resolved Procedure's plan performs a provider write — the one fact
 * the run-start bound turns on (ADR-0057 D-C), derived here so that a
 * definition and a claim about it can never disagree.
 *
 * `undefined` for a definition that does not load, and for one nothing asked
 * about: both mean this reading has no answer, and a line with no answer stays
 * printed.
 */
function declaresPublish(definition: ProcedureDefinition | null | undefined): boolean | undefined {
  return definition == null
    ? undefined
    : definition.steps.some((step) => step.executor === 'publish');
}

/**
 * **One answer for one named intention** (ADR-0060 D-D and D-F), asked by both
 * panels that show one — the Case, and the committed proposal awaiting opening
 * — and by the line derivation that decides whether the first Run is offered.
 * They ask the same question of the same function, which is ADR-0043 D-B's
 * discipline: a surface cannot show one answer while a line acts on another.
 *
 * Every `null` in the composed target is a fact about the record or the tree,
 * never a guess: a definition that does not load contributes no steps, no
 * `mutating` and no publish answer, and the page says it does not load.
 */
function readIntendedProcedure(
  inputs: Pick<
    StudioProposalInputs,
    'committedProcedures' | 'acceptedProcedures' | 'procedureDefinitions'
  >,
  intended: { readonly procedureId: string; readonly version: string } | null,
): FirstRunInputs {
  if (!intended) {
    return { intended: null, publishes: undefined, committed: false, accepted: false, shown: null };
  }

  const ref = reviewedArtifactKey(intended.procedureId, intended.version);
  const definition = inputs.procedureDefinitions.get(ref) ?? null;
  const committed = inputs.committedProcedures.some(
    (artifact) =>
      reviewedArtifactKey(artifact.definition.procedureId, artifact.definition.version) === ref,
  );
  const accepted = inputs.acceptedProcedures.get(ref);

  return {
    intended: { id: intended.procedureId, version: intended.version },
    publishes: declaresPublish(definition),
    committed,
    accepted: accepted !== undefined,
    shown: {
      id: intended.procedureId,
      version: intended.version,
      resolves: definition !== null,
      committed,
      acceptance_decision_id: accepted?.decisionId ?? null,
      accepted_at: accepted?.acceptedAt ?? null,
      mutating: definition === null ? null : definition.mutating,
      publishes: declaresPublish(definition) ?? null,
      steps:
        definition === null
          ? []
          : definition.steps.map((step) => ({
              step_id: step.stepId,
              title: step.title,
              executor: step.executor,
              check_ref: step.executor === 'check' ? `${step.checkId}@${step.checkVersion}` : null,
            })),
      note: INTENDED_PROCEDURE_NOTE,
      no_grant_note: INTENDED_PROCEDURE_NO_GRANT_NOTE,
    },
  };
}

function caseNextCommand(
  listed: ListedCase,
  runs: readonly StudioRun[],
  procedureDefinitions: ReadonlyMap<string, ProcedureDefinition | null>,
  firstRun: FirstRunInputs,
): StudioNextCommand | null {
  const act = caseAct(listed);
  if (act !== null) {
    return {
      what: 'This Case is open and has not been accepted. Nothing may run under it yet.',
      command: `continuity case accept ${listed.caseId} --reason outcome-agreed`,
      complete: true,
      note:
        'Accepting records the human-floor Decision that authorises work on this Case. The reason ' +
        'code is yours to choose from the four the CLI lists, and a publish grant is a separate, ' +
        'deliberate `--may-publish` you add yourself.',
      // The judgment act (D-F). It is a pure ledger append, it is instantaneous,
      // and its whole substance is a human judgment — which is exactly why the
      // Decision behind it may be recorded from a second surface without the
      // floor moving. A grant is never part of it, on any surface.
      act,
      printed_only_note: null,
    };
  }
  if (listed.lifecycle === 'completed') return null;

  const latest = runs.at(-1);
  if (!latest) {
    // **The first Run** (ADR-0060 D-D). The record proposes it exactly when the
    // Case's own committed proposal named a Procedure, that Procedure resolves
    // here and is accepted at that exact version, and its plan performs no
    // provider write. Every other state keeps the printed line and says which
    // one it is.
    //
    // The bound ADR-0057 D-C set is **satisfied rather than excepted**: the
    // choice was originated in a file a person authored and a person accepted,
    // and this page still offers no choice at all — it echoes an identity the
    // record already holds, exactly as it does for the other six acts.
    const intended = firstRun.intended;
    if (!intended) {
      return {
        what: 'This Case is accepted and no Run has been started under it.',
        command: `continuity run start --case ${listed.caseId} --procedure <id@version>`,
        complete: false,
        note: FIRST_RUN_NOTES.none,
        act: null,
        printed_only_note: RUN_START_PRINTED_ONLY_NOTE,
      };
    }

    const intendedRef = `${intended.id}@${intended.version}`;
    const what = 'This Case is accepted and no Run has been started under it.';
    const command = `continuity run start --case ${listed.caseId} --procedure ${intendedRef}`;

    if (firstRun.publishes === undefined) {
      // It does not load. **Which of the two reasons** is what the sentence
      // owes the reader: a definition the project commits and nobody has
      // accepted is a person's act away from loading, and one that is not here
      // at all is not.
      return {
        what,
        command,
        complete: false,
        note:
          firstRun.committed && !firstRun.accepted
            ? FIRST_RUN_NOTES.unaccepted(intendedRef)
            : FIRST_RUN_NOTES.unresolvable(intendedRef),
        act: null,
        printed_only_note: RUN_START_PRINTED_ONLY_NOTE,
      };
    }

    if (firstRun.publishes) {
      return {
        what,
        command,
        complete: false,
        note: FIRST_RUN_NOTES.publishes(intendedRef),
        act: null,
        printed_only_note: RUN_START_PUBLISHES_NOTE,
      };
    }

    return {
      what,
      command,
      complete: true,
      note: FIRST_RUN_NOTES.offered(intendedRef),
      act: 'run-start',
      printed_only_note: null,
      run_start: { case_id: listed.caseId, procedure_ref: intendedRef, resume_run_id: null },
    };
  }
  const ref = `${latest.procedure.id}@${latest.procedure.version}`;
  const publishes = declaresPublish(procedureDefinitions.get(ref));
  const offered = publishes === false;
  return {
    what:
      latest.verification === 'passed'
        ? 'This Case is accepted, its latest Run verified, and it is still open.'
        : 'This Case is accepted and its latest Run did not verify it.',
    command: `continuity run start --case ${listed.caseId} --procedure ${ref}`,
    complete: true,
    note:
      'A fresh attempt, bound to the Procedure the latest Run used. It runs under the Decision ' +
      `already recorded for this Case; nothing here grants anything new. ${
        offered ? RUN_START_OFFERED_NOTE : ''
      }`.trimEnd(),
    // The seventh act (ADR-0057 D-C): offered exactly where the record
    // proposes the complete line and the Procedure's plan performs no
    // provider write; printed with its reason everywhere else.
    act: offered ? 'run-start' : null,
    printed_only_note: offered
      ? null
      : publishes === true
        ? RUN_START_PUBLISHES_NOTE
        : RUN_START_PRINTED_ONLY_NOTE,
    ...(offered
      ? { run_start: { case_id: listed.caseId, procedure_ref: ref, resume_run_id: null } }
      : {}),
  };
}

function composeRun(
  listed: ListedRun,
  explanation: DecodedRunExplanation,
  caseTitles: ReadonlyMap<string, string>,
  publishConfirmedRunIds: ReadonlySet<string>,
  resumable: ResumeReadiness,
  procedureDefinitions: ReadonlyMap<string, ProcedureDefinition | null>,
): StudioRun {
  const decision = explanation.decision;
  const revision = explanation.sourceRevision;

  const sourceRevision: StudioSourceRevision | null = revision
    ? {
        head: 'head' in revision ? revision.head : null,
        dirty: 'dirty' in revision ? revision.dirty : null,
        untracked: 'untracked' in revision ? revision.untracked : false,
        note: SOURCE_REVISION_NOTE,
      }
    : null;

  const confirmed = publishConfirmedRunIds.has(listed.runId);
  // The explanation carries effects in one flat array and each step names its
  // own by id, so the association is resolved here rather than travelling to a
  // renderer. It is the whole of what `StudioRun.effects` was ever used for, and
  // what it buys is one sentence rather than four unread fields (ADR-0063 D-3).
  const effectsById = new Map(explanation.effects.map((effect) => [effect.effectId, effect]));
  const steps = explanation.steps.map((step) =>
    composeStep(step, confirmed, explanation.schemaVersion, effectsById),
  );

  return {
    run_id: listed.runId,
    case_id: listed.caseId,
    signal_id: explanation.signalId,
    case_title: caseTitles.get(listed.caseId) ?? listed.caseId,
    attempt: listed.attempt,
    // A resumed Run is a new Run that names the one it continues (rule 15). No
    // view may render it as the same Run.
    resumes_run_id: explanation.resumesRunId ?? null,
    execution: listed.execution,
    verification: listed.verification,
    started_at: listed.startedAt,
    procedure: { id: explanation.procedure.id, version: explanation.procedure.version },
    source_revision: sourceRevision,
    decision: {
      decision_id: decision.id,
      kind: decision.kind,
      status: decision.status,
      scope: [...decision.scope],
      actor: decision.actor ?? '',
      decided_at: decision.decidedAt ?? '',
      summary: decision.summary,
      reason_code: decision.reasonCode,
    },
    capture_policy: explanation.capturePolicy,
    trace_id: explanation.traceId,
    completion_conditions: explanation.completionConditions.map((condition) => ({
      id: condition.id,
      statement: condition.statement,
      check_ids: [...condition.checkIds],
    })),
    steps,
    checks: explanation.checks.map(composeCheck),
    failures: explanation.failures.map(composeFailure),
    timeline: explanation.timeline.map(composeTimelineEntry),
    diagnostics: {
      required_truth_record_count: explanation.diagnostics.requiredTruthRecordCount,
      optional_telemetry_record_count: explanation.diagnostics.optionalTelemetryRecordCount,
      redaction_count: explanation.diagnostics.redactionCount,
      truncated_record_count: explanation.diagnostics.truncatedRecordCount,
      presentation_note: PRESENTATION_NOTE,
    },
    next_command: runNextCommand(listed, explanation.procedure, resumable, procedureDefinitions),
  };
}

/**
 * A Run recorded interrupted is the one Run state that names a next act — and
 * from increment 26 there are **two** acts it can name, decided by whether the
 * record holds anything a continuation could carry (rule 15, ADR-0034 D-L).
 *
 * Neither is a control, and the rule that keeps them printed is **not** "the
 * semantics are not real yet" — they are, from this increment. It is ADR-0033's
 * own cut, unchanged and with its own trigger: **a resumed Run is a Run, and a
 * Run is work rather than a Decision.** A future session reading "the semantics
 * are real" must not read it as permission.
 *
 * **What decides it is `resume-plan.ts` and nothing here** (ADR-0050 D-H). Until
 * 2026-07-31 this asked only whether the Run was recorded interrupted, which was
 * wrong in both directions: it offered nothing for a **failed** Run, although
 * since ADR-0048 D-E a publication that pushed and could not open its pull
 * request is exactly the failure a continuation answers; and it offered a
 * continuation for a Run whose Case a later Run had completed, which the command
 * refuses by name.
 */
function runNextCommand(
  listed: ListedRun,
  procedure: DecodedRunExplanation['procedure'],
  resumable: ResumeReadiness,
  procedureDefinitions: ReadonlyMap<string, ProcedureDefinition | null>,
): StudioNextCommand | null {
  const ref = `${procedure.id}@${procedure.version}`;
  const freshAttempt = `continuity run start --case ${listed.caseId} --procedure ${ref}`;
  const publishes = declaresPublish(procedureDefinitions.get(ref));
  // The seventh act's bound, on the Run panel's lines (ADR-0057 D-C): offered
  // exactly where the plan performs no provider write, printed with its
  // reason everywhere else — a continuation of a publishing Run publishes,
  // so the publication-unsettled one stays terminal.
  const offerable = publishes === false;
  const printedOnly = publishes === true ? RUN_START_PUBLISHES_NOTE : RUN_START_PRINTED_ONLY_NOTE;
  if (!resumable.can) {
    if (listed.execution !== 'interrupted') return null;
    // Never silence, and never a disabled control: the line is the fresh
    // attempt, and the page says **why this Run cannot be resumed**.
    return {
      what:
        'The process that owned this Run exited. It cannot be continued, so a fresh attempt is ' +
        `the act. ${resumable.why}`,
      command: freshAttempt,
      complete: true,
      note:
        'A new attempt of the same Case, bound to the same Procedure version this Run recorded. ' +
        'The interrupted Run stays in the ledger exactly as it is, and a fresh attempt redoes ' +
        `every step it recorded. ${offerable ? RUN_START_OFFERED_NOTE : ''}`.trimEnd(),
      act: offerable ? 'run-start' : null,
      printed_only_note: offerable ? null : printedOnly,
      ...(offerable
        ? { run_start: { case_id: listed.caseId, procedure_ref: ref, resume_run_id: null } }
        : {}),
    };
  }
  const answers =
    resumable.replays === 0
      ? ''
      : `${resumable.replays} recorded ${resumable.replays === 1 ? 'answer' : 'answers'}`;
  const candidate = resumable.restores
    ? 'the candidate its delegated worker produced, rebuilt from the durable artifact its record ' +
      'names'
    : '';
  const carried = [answers, candidate].filter((part) => part.length > 0).join(', and ');
  return {
    what:
      listed.execution === 'interrupted'
        ? 'The process that owned this Run exited, and its record holds something a continuation ' +
          'can carry.'
        : 'This Run failed with its publication unsettled — the branch is on the provider and the ' +
          'pull request is not. A continuation answers that reason rather than skipping it.',
    command: `continuity run start --resume ${listed.runId}`,
    complete: true,
    note:
      `This starts a NEW Run that names this one. It carries ${carried} and nothing else; every ` +
      'command is re-run and every Check is re-evaluated, so no verification is carried across. ' +
      'The Case and the Procedure version come from this Run’s own record, and it runs under the ' +
      'Case’s latest Decision. A fresh attempt is still available, and redoes everything:\n' +
      `  ${freshAttempt}${offerable ? `\n${RUN_START_OFFERED_NOTE}` : ''}`,
    act: offerable ? 'run-start' : null,
    printed_only_note: offerable ? null : printedOnly,
    ...(offerable
      ? { run_start: { case_id: null, procedure_ref: null, resume_run_id: listed.runId } }
      : {}),
  };
}

/**
 * One step, from its typed facts (ADR-0050).
 *
 * `details.kind` selects the rendering, not the free-string `executor` beside
 * it: until 2026-07-31 this compared `executor === 'publish'` and
 * `executor === 'delegation'`, which is behaviour inferred from a name the
 * contract has never constrained.
 */
type RecordedEffects = ReadonlyMap<string, DecodedRunExplanation['effects'][number]>;

function composeStep(
  step: DecodedRunExplanation['steps'][number],
  publishConfirmed: boolean,
  version: DecodedRunExplanation['schemaVersion'],
  effectsById: RecordedEffects,
): StudioStep {
  const executionRecord = step.execution;
  const details = step.details;

  const execution: StudioStepExecution | null = executionRecord
    ? {
        model_id: executionRecord.model.id,
        model_label: executionRecord.model.label,
        effort: executionRecord.effort,
        selected_by: executionRecord.selectedBy ?? '',
        catalog_version: executionRecord.catalogVersion ?? null,
        justification: executionRecord.justification,
        objective: executionRecord.composedContext?.objective ?? '',
        rationale: executionRecord.composedContext?.rationale ?? '',
        est_tokens: executionRecord.composedContext?.estTokens ?? 0,
      }
    : null;

  return {
    step_id: step.stepId,
    title: step.title,
    executor: step.executor,
    status: step.status,
    action: step.action,
    duration_ms: step.durationMs ?? 0,
    check_id: step.checkId ?? null,
    bounded_output: step.boundedOutput ?? null,
    execution,
    replayed_from: step.replayedFrom
      ? {
          run_id: step.replayedFrom.runId,
          step_index: step.replayedFrom.stepIndex,
          note: REPLAYED_STEP_NOTE,
        }
      : null,
    publish: publishFacts(step, publishConfirmed, version, effectsById),
    delegation:
      details?.kind === 'delegation'
        ? { observations: [...renderDelegationDetails(details)], isolation_note: ISOLATION_NOTE }
        : null,
    isolation_note: details?.kind === 'delegation' ? ISOLATION_NOTE : null,
  };
}

/**
 * A publish step's three facts, kept as three (rule 6).
 *
 * They are **rendered from the typed facts** the explanation carries, by the one
 * module that holds every sentence this product says about a publication. Until
 * 2026-07-31 they were read back out of the step's own rendering by their
 * labels, so a label nobody had declared decided whether two of the three facts
 * existed at all (ADR-0050).
 *
 * `confirmed` is **not** among them: it is derived from whether this Run spent
 * the Case's grant, which is itself derived from an observation the ledger
 * recorded. So the act's success can never read as the observation's, even when
 * the act row says "reported success".
 *
 * **The fallback survives, with its reason replaced** (ADR-0050 D-G). A publish
 * step from a document written before `0.6.0` carries no typed details, and its
 * recorded rendering is shown **whole** rather than silently emptied — an
 * unreadable record is a fact about the record, not a licence to invent one. It
 * now fires on the document's version rather than on a failed match, so it says
 * something true about *why*. `explainRun` always emits the current version, so
 * this path is proven by the historical fixtures and unreached in production.
 */
function publishFacts(
  step: DecodedRunExplanation['steps'][number],
  confirmed: boolean,
  version: DecodedRunExplanation['schemaVersion'],
  effectsById: RecordedEffects,
): StudioPublishFacts | null {
  const details = step.details;
  if (details !== undefined && details.kind !== 'publish') return null;
  if (details === undefined && step.executor !== 'publish') return null;

  const rows =
    details === undefined
      ? {
          intent: step.boundedOutput ?? '',
          act: '',
          observed: '',
        }
      : renderPublicationRows(details);

  return {
    ...rows,
    // The boolean itself does not cross: it varies with the record and no
    // rendering read it, while the sentence composed from it is what a person
    // sees (ADR-0065 D-9). Same shape as `reversibility_note` beside it.
    confirmation_note: confirmed ? PUBLISH_CONFIRMED_NOTE : PUBLISH_UNCONFIRMED_NOTE,
    merge_note: PUBLISH_MERGE_NOTE,
    review_note: PUBLISH_REVIEW_NOTE,
    // A fourth **note**, never a fourth row (ADR-0036 D-F). It is the runtime's
    // own sentence, read from the explanation rather than composed here, so
    // this page cannot say something the CLI and the pull request do not.
    base_note: step.publicationNote ?? null,
    // Why the rows are what they are, when the record predates typed facts.
    predates_typed_facts: details === undefined ? PUBLISH_PREDATES_TYPED_FACTS(version) : null,
    reversibility_note: reversibilityNote(step, effectsById),
  };
}

/**
 * What the record says about undoing this step's effect, in words.
 *
 * A publish step records exactly one effect, and `some` rather than `every` is
 * the safe reading of a record that held more than one: an irreversible effect
 * among reversible ones is still an irreversible step. `null` when the step
 * names no effect at all — a fact about the record, and never a claim that
 * there was nothing to undo.
 */
function reversibilityNote(
  step: DecodedRunExplanation['steps'][number],
  effectsById: RecordedEffects,
): string | null {
  const recorded = step.effectIds.flatMap((effectId) => {
    const effect = effectsById.get(effectId);
    return effect ? [effect] : [];
  });
  if (recorded.length === 0) return null;
  return recorded.some((effect) => !effect.reversible)
    ? PUBLISH_IRREVERSIBLE_NOTE
    : PUBLISH_REVERSIBLE_NOTE;
}

function composeCheck(check: DecodedRunExplanation['checks'][number]): StudioCheck {
  return {
    result_id: check.resultId,
    check_id: check.checkId,
    version: check.version,
    name: check.name,
    status: check.status,
    completion_condition_ids: [...check.completionConditionIds],
    proof: check.proof.map((proof) => ({
      id: proof.id,
      digest: proof.digest,
      availability: proof.availability,
      sanitized: proof.sanitized,
      truncated: proof.truncated,
    })),
    duration_ms: check.durationMs,
    reason_code: check.reasonCode,
  };
}

function composeFailure(failure: DecodedRunExplanation['failures'][number]): StudioFailure {
  return {
    code: failure.code,
    message: failure.message,
    step_id: failure.stepId,
  };
}

function composeTimelineEntry(
  entry: DecodedRunExplanation['timeline'][number],
): StudioTimelineEntry {
  return {
    event_id: entry.eventId,
    at: entry.at,
    kind: entry.kind,
    title: entry.title,
    detail: entry.detail,
    step_id: entry.stepId ?? null,
    reason_code: entry.reasonCode ?? null,
  };
}

// --------------------------------------------------------------- the query --

export interface StudioSnapshotOptions {
  readonly capturePolicy: CapturePolicy;
  /** Replaced with `<project>` by the run explanation, so no absolute path reaches the page. */
  readonly projectRoot: string;
  readonly continuityVersion: string;
}

/**
 * Build the snapshot from the existing queries, over **one** session. It reads
 * and does nothing else: no lock is taken, nothing is swept, and nothing is
 * appended, which is why it succeeds while a Run executes (ADR-0030's C3 is
 * what makes that true).
 *
 * Until 2026-07-30 it opened every query's own pair of replays: on this
 * repository's record that was 194 replays of a 790-event ledger for one page,
 * and no two of them were guaranteed to describe the same moment. It is now one
 * (ADR-0042). Making the resulting document **coherent** — and settling
 * `event_count` against the transition count the session now carries — is
 * `C04`'s work; this session gives it one reading to be coherent about.
 */
/**
 * What the proposal derivations read beyond the session (ADR-0055 D-D clause
 * 1): the committed artefacts behind the artifacts port, and the deterministic
 * scanner the rescan preview runs. Both are readings; neither is authority.
 *
 * **It gained no member in increment 39, and that is deliberate** (ADR-0062
 * D-6). {@link readStudioProposals} is the served endpoints' proposal
 * preflight — a third surface that decides whether an act may proceed — so it
 * must be as unable to observe process liveness as the other two.
 */
export type StudioProposalSources = Pick<ApplicationPorts, 'artifacts' | 'scanner'>;

/**
 * What a **whole document** reads beyond the session: the proposal sources
 * above, and — since increment 39 — **one reading of the run lock** (ADR-0062
 * D-5, D-6). All three are readings; none is authority.
 *
 * **`runLock` is narrowed to `inspect`**, with `C10`'s own idiom — the one
 * `RecordWritePorts` already uses for `workspace`. What that buys is stated
 * rather than assumed: `acquire` would take the lock a Run holds, and
 * `reclaimIfStale` would remove a dead one, which is the step a bystander takes
 * **before** recording a Run interrupted. Neither is on this type, so a document
 * build cannot do either.
 *
 * **And it is a type of its own rather than a widening of
 * {@link StudioProposalSources}**, because the three act preflights —
 * `readStudioCaseAct`, `readStudioRunStart` and `readStudioProposals` — hold no
 * lock port at all, and a widened shared type would have handed one to the
 * third. `capability-boundaries.test.ts` compiles every half of that.
 */
export type StudioDocumentSources = StudioProposalSources & {
  readonly runLock: Pick<LockPort, 'inspect'>;
};

/**
 * What one deterministic rescan came to, derived against the Profile the session
 * already resolved so that no second replay happens.
 *
 * **Three states, and until increment 38 there were two** (ADR-0061 D-6). The
 * derivation returned `T | null`, and `null` meant both "the rescan proposes no
 * change" — silent, and correct, because the derivation invents no work — and
 * "the deterministic scan **refused**", which is the project's own declaration
 * having drifted away from the accepted Profile. The second is a fact about the
 * project the page must be able to show: the CLI prints it in full,
 * `profile-diff.schema.json` says the refusal *is* the diff, and
 * `resolveProcedures` three functions below carries the same rule for a
 * Procedure. The Profile did not get the treatment the Procedure got.
 *
 * The union is internal. Nothing public moves, and no schema exists to move: the
 * Studio snapshot's own trigger — a second consumer outside this repository —
 * stands unfired (ADR-0033).
 */
export type StudioProfileRescanState =
  /** A fresh deterministic scan proposes exactly the accepted content. */
  | { readonly kind: 'no-change' }
  /** A fresh scan proposes a change, and a person may accept it as proposed. */
  | ({ readonly kind: 'proposes' } & StudioProfileRescanInput)
  /** The scan refused, and the refusal is the diff a person must resolve. */
  | { readonly kind: 'refused'; readonly refusal: string };

export async function deriveProfileRescan(
  session: ReadSession,
  scanner: ApplicationPorts['scanner'],
): Promise<StudioProfileRescanState> {
  const preview = await rescanPreview(
    { scanner, definitions: session.ports.definitions },
    session.profile,
  );
  // Asked first, because a refusal is the one state that carries no proposal
  // and is still a diff. `diffProfile` refuses to build one without quoting the
  // scanner, so this branch always has something to say.
  if (preview.diff?.scanRefusal !== undefined) {
    return { kind: 'refused', refusal: preview.diff.scanRefusal };
  }
  if (preview.proposal === null || preview.diff === null || !preview.diff.changed) {
    return { kind: 'no-change' };
  }
  return {
    kind: 'proposes',
    proposal: preview.proposal,
    proposalDigest: session.ports.digest.sha256(canonicalJson(toRecord(preview.proposal))),
    changeSummary: summarizeProfileDiff(preview.diff),
  };
}

/**
 * Load each named Procedure, once, keeping "does not load here" as an answer
 * rather than an error (ADR-0034 D-L): this is a read-only page, and a drifted
 * or absent definition is a fact about the project it must be able to show.
 */
async function resolveProcedures(
  definitions: ApplicationPorts['definitions'],
  refs: Iterable<string>,
): Promise<ReadonlyMap<string, ProcedureDefinition | null>> {
  const resolved = new Map<string, ProcedureDefinition | null>();
  for (const ref of new Set(refs)) {
    if (resolved.has(ref)) continue;
    const [id, version] = ref.split('@');
    try {
      resolved.set(ref, (await definitions.loadProcedure(id ?? '', version ?? '')).definition);
    } catch {
      resolved.set(ref, null);
    }
  }
  return resolved;
}

/** The `id@version` of each named intention, skipping the Cases that name none. */
function intendedProcedureRefs(
  intentions: readonly ({ readonly procedureId: string; readonly version: string } | null)[],
): readonly string[] {
  return intentions.flatMap((intended) =>
    intended ? [reviewedArtifactKey(intended.procedureId, intended.version)] : [],
  );
}

export async function buildStudioSnapshot(
  session: ReadSession,
  options: StudioSnapshotOptions,
  sources: StudioDocumentSources,
): Promise<StudioSnapshot> {
  const ports = session.ports;
  const profile = session.profile;

  const signals = await listSignals(session);
  const cases = await listCases(session);
  const runs = await listRuns(session);
  const acceptedBriefs = await listAcceptedBriefs(session);

  const inspectedSignals: SignalInspection[] = [];
  for (const signal of signals) {
    inspectedSignals.push(await inspectSignal(session, signal.signalId));
  }
  const inspectedCases: CaseInspection[] = [];
  for (const entry of cases) {
    inspectedCases.push(await inspectCase(session, entry.caseId));
  }
  const explainedRuns: DecodedRunExplanation[] = [];
  for (const run of runs) {
    explainedRuns.push(
      await explainRun(session, run.runId, {
        capturePolicy: options.capturePolicy,
        projectRoot: options.projectRoot,
      }),
    );
  }

  // The committed artefacts, read behind the artifacts port (ADR-0055 D-D
  // clause 1). They are read here, before the definitions, because one of them
  // names a Procedure the reading below has to resolve.
  const committedProcedures = await sources.artifacts.listProcedures();
  const committedBriefs = await sources.artifacts.listBriefs();
  const committedCaseProposals = await sources.artifacts.listCaseProposals();
  const committedSignalEnvelopes = await sources.artifacts.listSignalEnvelopes();

  // Each Run's Procedure as it loads now. A definition that no longer loads is
  // `null` rather than an error: this is a read-only page, and a drifted or
  // absent definition is a fact about the project it must be able to show rather
  // than a reason to refuse to render (ADR-0034 D-L).
  //
  // **Three sources name a Procedure, and all three are asked** (ADR-0060 D-D,
  // D-F): every Run's, every opened Case's intention, and every **committed
  // proposal's** intention. The third was missing until it was caught on this
  // repository's own record: a proposal named a Procedure nothing else named,
  // so the panel that shows it whole reported "does not load at this revision"
  // about a definition that loads perfectly — a page saying something false
  // about the project, at exactly the moment a person is deciding whether to
  // open the Case.
  const definitions = await resolveProcedures(ports.definitions, [
    ...runs.map((run) => run.procedure),
    ...intendedProcedureRefs([
      ...inspectedCases.map((record) => record.intendedProcedure ?? null),
      ...committedCaseProposals.map((artifact) => artifact.proposal.intendedProcedure ?? null),
    ]),
  ]);

  // One answer per Run, **from the module the command decides from**, so a
  // printed line and a refusal cannot disagree (ADR-0050 D-H).
  const readiness = new Map<string, ResumeReadiness>();
  for (const run of runs) {
    const recorded = session.state.runs.get(run.runId);
    if (!recorded) continue;
    readiness.set(
      run.runId,
      resumeReadiness({
        run: recorded,
        owner: session.state.cases.get(recorded.record.caseId),
        procedure: definitions.get(run.procedure) ?? null,
      }),
    );
  }

  // The pending Profile proposal, by the same deterministic rescan the CLI
  // previews — against the Profile this session already resolved, so the
  // snapshot's one-replay property holds (ADR-0055 D-D clause 1).
  const profileRescan = await deriveProfileRescan(session, sources.scanner);

  // The one thing this document reads from outside the record (ADR-0062 D-5).
  // Its moment is read here rather than borrowed from `generated_at`, because
  // the fact can change with no event in between and an observation that does
  // not carry its own moment is a live claim wearing a fact's clothes.
  const runLock: StudioRunLockReading = {
    observedAt: ports.clock.now(),
    inspected: await sources.runLock.inspect(),
  };

  return composeStudioSnapshot({
    generatedAt: ports.clock.now(),
    continuityVersion: options.continuityVersion,
    // Both from the session rather than re-derived from the projection
    // (ADR-0043 D-E): the session states what it read, and it refused before a
    // body ran if there was no accepted Profile — so the optional chain that
    // stood here guarded a state this line cannot be reached in.
    eventCount: session.ledger.eventCount,
    profile,
    profileDigest: session.profileIdentity.digest,
    signals,
    cases,
    runs,
    acceptedBriefs,
    inspectedSignals,
    inspectedCases,
    explainedRuns,
    resumeReadiness: readiness,
    procedureDefinitions: definitions,
    committedProcedures,
    committedBriefs,
    committedCaseProposals,
    committedSignalEnvelopes,
    profileRescan,
    acceptedProcedures: session.state.acceptedProcedures,
    acceptedBriefKeys: [...session.state.acceptedBriefs.keys()],
    runLock,
  });
}

// ------------------------------------------------ the two composed entries --

/**
 * **One document, from one reading, for every mode** (ADR-0043 D-A).
 *
 * File mode and served mode ask the same question of the same application
 * layer, and until this existed they each opened their own session and composed
 * their own option object — two constructions that happened to agree. This is
 * the one construction; a mode differs from a mode in the {@link StudioSurface}
 * it renders the document with, which is transport rather than domain data, and
 * a test compares the two documents field for field.
 */
export async function readStudioSnapshot(
  ports: QueryPorts & StudioDocumentSources,
  options: StudioSnapshotOptions,
): Promise<StudioSnapshot> {
  return withReadSession(ports, (session) => buildStudioSnapshot(session, options, ports));
}

/**
 * What the record proposes for **one** Case: the served endpoint's own
 * authority preflight, and the three answers it distinguishes.
 *
 * It is deliberately not a `StudioNextCommand`: the endpoint needs the act and
 * the absence of the Case, and giving it the rendered line would invite it to
 * read a sentence for a verdict.
 */
export type StudioCaseAct =
  | { readonly outcome: 'unknown-case' }
  | { readonly outcome: 'no-act' }
  | { readonly outcome: 'proposes'; readonly act: StudioActKind };

/**
 * What the record proposes, read freshly for the served endpoints' own
 * preflight (ADR-0055 D-D clause 3). It is the same derivation the page's own
 * printed lines and controls come from — one function, {@link composeProposals}
 * — so a surface cannot offer an act this reading would not derive, and the
 * endpoint cannot refuse one it derived. **It is a reading, and a reading is
 * never authority**: the act itself re-derives its own bound under the writer
 * lock, exactly as the Case acceptance does (ADR-0043 D-C).
 */
export async function readStudioProposals(
  ports: QueryPorts & StudioProposalSources,
): Promise<StudioProposals> {
  return withReadSession(ports, async (session) => {
    const signals = await listSignals(session);
    const cases = await listCases(session);
    const inspectedCases: CaseInspection[] = [];
    for (const entry of cases) inspectedCases.push(await inspectCase(session, entry.caseId));
    const committedCaseProposals = await ports.artifacts.listCaseProposals();
    return composeProposals({
      signals,
      inspectedCases,
      committedProcedures: await ports.artifacts.listProcedures(),
      committedBriefs: await ports.artifacts.listBriefs(),
      committedCaseProposals,
      committedSignalEnvelopes: await ports.artifacts.listSignalEnvelopes(),
      profileRescan: await deriveProfileRescan(session, ports.scanner),
      acceptedProcedures: session.state.acceptedProcedures,
      acceptedBriefKeys: [...session.state.acceptedBriefs.keys()],
      // The proposal panel shows a named intention whole, so this reading
      // resolves the ones the committed proposals name — and only those
      // (ADR-0060 D-F).
      procedureDefinitions: await resolveProcedures(
        session.ports.definitions,
        intendedProcedureRefs(
          committedCaseProposals.map((artifact) => artifact.proposal.intendedProcedure ?? null),
        ),
      ),
    });
  });
}

/**
 * Ask the record whether it proposes an act for **one** Case (ADR-0043 D-B).
 *
 * One reading, one list, and {@link caseAct} — the same function the page's own
 * printed line is derived by, so a surface cannot offer an act this would
 * refuse. Until 2026-07-30 the served endpoint answered this by building the
 * whole document — every Signal inspected, every Case inspected, every Run
 * explained, every Procedure definition loaded — and then performing one
 * `find`; the option object it needed for that went with it.
 *
 * **It is a reading, and a reading is never authority.** What it decides is
 * whether to refuse before the writer lock is taken, which is where refusal
 * precedence puts a lockless judgment (`invariant-matrix.md` §3). The act
 * itself re-derives the same fact under the lock, and ADR-0043 D-C says why.
 */
export async function readStudioCaseAct(ports: QueryPorts, caseId: string): Promise<StudioCaseAct> {
  return withReadSession(ports, async (session): Promise<StudioCaseAct> => {
    const listed = (await listCases(session)).find((entry) => entry.caseId === caseId);
    if (!listed) return { outcome: 'unknown-case' };
    const act = caseAct(listed);
    return act === null ? { outcome: 'no-act' } : { outcome: 'proposes', act };
  });
}

/**
 * What the run-start endpoint asks the record before it acts (ADR-0057 D-C
 * clause 3): is the exact requested line still one the record proposes?
 *
 * `proposes` or a refusal with the product's own sentence — the same facts the
 * page's own lines are derived from, read freshly. **It is a reading, and a
 * reading is never authority**: `startRunCommand` re-derives everything under
 * the lock exactly as it always has, and the no-publication bound fires there
 * too, by capability, before any lock. What this buys is a refusal that names
 * what moved — a Case that completed, a latest Run whose Procedure moved, a
 * continuation the command no longer allows — before anything is started.
 */
export type StudioRunStartRequest =
  | { readonly kind: 'fresh'; readonly caseId: string; readonly procedureRef: string }
  | { readonly kind: 'continuation'; readonly resumeRunId: string };

export type StudioRunStartAct =
  { readonly outcome: 'proposes' } | { readonly outcome: 'refuses'; readonly message: string };

const RUN_START_ONLY_PROPOSED =
  'This surface can only start a Run the record itself proposes, so nothing was started and ' +
  'nothing was recorded.';

export async function readStudioRunStart(
  ports: QueryPorts,
  request: StudioRunStartRequest,
): Promise<StudioRunStartAct> {
  return withReadSession(ports, async (session): Promise<StudioRunStartAct> => {
    const refuse = (why: string): StudioRunStartAct => ({
      outcome: 'refuses',
      message: `${why} ${RUN_START_ONLY_PROPOSED}`,
    });
    const publishesNow = async (id: string, version: string): Promise<boolean | null> => {
      try {
        const resolved = await session.ports.definitions.loadProcedure(id, version);
        return resolved.definition.steps.some((step) => step.executor === 'publish');
      } catch {
        return null;
      }
    };

    if (request.kind === 'fresh') {
      const caseState = session.state.cases.get(request.caseId);
      if (!caseState) return refuse(`There is no Case ${request.caseId} in this record.`);
      if (caseState.acceptance !== 'accepted') {
        return refuse(
          `Case ${request.caseId} is awaiting its acceptance, so what the record proposes for ` +
            'it is the acceptance, not a Run.',
        );
      }
      if (caseState.lifecycle !== 'open') {
        return refuse(`Case ${request.caseId} is completed, so no further Run is proposed for it.`);
      }
      const latestRunId = caseState.runIds.at(-1);
      const latest = latestRunId === undefined ? undefined : session.state.runs.get(latestRunId);
      // **The first Run** (ADR-0060 D-E). With no Run under the Case, the ref
      // the record proposes is the Case's own `intended_procedure` — what its
      // committed proposal named, copied into the ledger at `case.opened` and
      // re-read here from a ledger replayed at this moment. With no intention
      // the record proposes only a template, and this refusal is the one it
      // has always given, unchanged.
      const intended = caseState.record.intendedProcedure;
      if (!latest && !intended) {
        return refuse(
          `No Run of Case ${request.caseId} has chosen a Procedure yet and its committed ` +
            'proposal named none, so the record proposes only a template: a first Run names ' +
            'its Procedure, and naming it is yours, at a terminal.',
        );
      }
      const proposedRef = latest
        ? `${latest.record.procedureId}@${latest.record.procedureVersion}`
        : `${intended?.procedureId ?? ''}@${intended?.version ?? ''}`;
      if (proposedRef !== request.procedureRef) {
        return refuse(
          latest
            ? `The latest Run of Case ${request.caseId} used ${proposedRef}, and this page ` +
                `proposed ${request.procedureRef}. Re-open the page and read the record as it ` +
                'is now.'
            : `The committed proposal Case ${request.caseId} was opened from named ` +
                `${proposedRef} as the Procedure its first Run should use, and this page ` +
                `proposed ${request.procedureRef}. Re-open the page and read the record as it ` +
                'is now.',
        );
      }
      // The remaining two conditions, asked freshly of the ref the record
      // proposed — whichever of the two sources proposed it. A project
      // Procedure loads only while a Decision has accepted its exact bytes, so
      // "it loads" is where acceptance is answered on this path.
      const publishes = latest
        ? await publishesNow(latest.record.procedureId, latest.record.procedureVersion)
        : await publishesNow(intended?.procedureId ?? '', intended?.version ?? '');
      if (publishes === null) {
        return refuse(`${proposedRef} does not load here, so nothing can be bound to it.`);
      }
      if (publishes) {
        return { outcome: 'refuses', message: runFromPageRefusal(proposedRef) };
      }
      return { outcome: 'proposes' };
    }

    const run = session.state.runs.get(request.resumeRunId);
    if (!run) return refuse(`There is no Run ${request.resumeRunId} in this record.`);
    const ref = `${run.record.procedureId}@${run.record.procedureVersion}`;
    const publishes = await publishesNow(run.record.procedureId, run.record.procedureVersion);
    if (publishes === true) {
      // A continuation of a publishing Run publishes — the
      // publication-unsettled case included — so it stays terminal under the
      // same bound, with the same reason (ADR-0057 D-C).
      return { outcome: 'refuses', message: runFromPageRefusal(ref) };
    }
    const readiness = resumeReadiness({
      run,
      owner: session.state.cases.get(run.record.caseId),
      procedure:
        publishes === null
          ? null
          : (
              await session.ports.definitions.loadProcedure(
                run.record.procedureId,
                run.record.procedureVersion,
              )
            ).definition,
    });
    if (!readiness.can) {
      return refuse(`Run ${request.resumeRunId} cannot be continued. ${readiness.why}`);
    }
    return { outcome: 'proposes' };
  });
}
