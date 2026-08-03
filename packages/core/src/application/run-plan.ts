import type {
  Case,
  CheckDefinition,
  Decision,
  ProcedureDefinition,
  ProjectProfile,
  SourceRevision,
} from '@continuity/contracts/runtime';

import type { PublicationPorts, RunStartPorts } from '../capabilities.js';
import { UsageError } from '../errors.js';
import type { PublicationTarget, ResolvedBrief, ResolvedDefinition } from '../ports.js';
import type { ProjectionState, RunState } from '../projection.js';
import {
  publishedCandidateUnder,
  readPublishGrant,
  runFromPageRefusal,
  unreconciledCandidatesUnder,
  type PublishGrant,
} from '../publication.js';
import { candidateBranch, candidateRef } from '../publication-text.js';

import { originRunId } from './candidates.js';
import { reviewedArtifactKey } from '../reviewed-artifact.js';
import { compileProcedure, procedureCheckRefs, type CompiledProcedure } from './procedure-plan.js';
import { resolveWorkerModels, type RequestedWorkerModel } from './worker-model.js';
import { withReadSession } from './read-session.js';
import { deriveResumePlan, requireRunToResume, type ResumePlan } from './resume-plan.js';

/**
 * **What a Run start is allowed to start from** (ADR-0044).
 *
 * Everything in this module runs **before any lock is taken**, and nothing in it
 * runs after — that is what the module boundary is for. The plan is resolved
 * from one reading of the record, judged, and handed to a short write session
 * that re-derives the two values another command can move and refuses if either
 * did.
 *
 * The four classes every input falls into are stated once, in ADR-0044 D-B:
 * **immutable**, **digest-pinned**, **revalidated under the writer session**, and
 * **deliberately observational**. A field added here belongs to one of them, and
 * an ADR says which.
 */

interface StartRunCommon {
  /**
   * A fresh file, outside the consumer repository, to receive the diff a
   * delegated run observed, before the clone is disposed (ADR-0025 D-K). Unset,
   * the diff evaporates with the clone, and that stays the default. It is not
   * an external effect of any kind: no branch, no push, no pull request. The
   * human applies the patch by hand or does not.
   */
  readonly diffOut?: string;
}

/** A fresh attempt: the human names the Case and the Procedure version. */
export interface StartFreshRunInput extends StartRunCommon {
  readonly caseId: string;
  readonly procedureId: string;
  readonly procedureVersion: string;
  readonly resumeRunId?: undefined;
}

/**
 * A continuation of an interrupted Run (ADR-0034 D-C, D-L).
 *
 * It names **only** the Run it continues. The Case and the Procedure version
 * come from that Run's own record, which *is* "what was reviewed is what runs":
 * asking a person to retype what the record already pins adds nothing and
 * invites a mismatch the product would then have to adjudicate.
 */
export interface ResumeRunInput extends StartRunCommon {
  readonly resumeRunId: string;
  readonly caseId?: undefined;
  readonly procedureId?: undefined;
  readonly procedureVersion?: undefined;
}

export type StartRunInput = StartFreshRunInput | ResumeRunInput;

/**
 * Everything a granted publish step needs, resolved before the first step runs
 * (ADR-0029 D-H).
 *
 * A Run that cannot publish must fail **before** an agent spends minutes doing
 * work, so every knowable refusal happens here: the grant, the container it
 * names, **that HEAD is on a branch and that branch is the base**, the
 * credential, **that the provider holds a ref at that base branch** (ADR-0059
 * D-D), any prior candidate of this Case the provider still holds, and whether
 * this attempt's own candidate ref already exists on the remote. Each refuses by
 * name, records nothing, and exits 2 — "the command could not be carried out; no
 * state changed", which is exactly true.
 *
 * The base branch appears twice in that list and means two different things, so
 * both are said: the first is **local** — a detached HEAD has no branch to open
 * a candidate against — and the second is what the **provider** answers about the
 * branch the first one resolved.
 */
/**
 * How many interrupted publications the reservation asks the provider about
 * before it stops and says so (ADR-0047 D-F).
 *
 * The set it bounds grows only by a human starting another Run after a crash,
 * and on every path this product has ever taken it is **zero**. The bound exists
 * so that "the preflight makes one provider read per crashed Run" is a statement
 * with a number in it rather than an unbounded loop nobody noticed.
 */
const MAX_RESERVATION_PROBES = 8;

export interface PublishPreflight {
  readonly grant: PublishGrant;
  readonly target: PublicationTarget;
  readonly baseBranch: string;
  readonly ref: string;
  readonly branch: string;
  readonly decisionId: string;
}

/**
 * The two values a Run's authority rests on that **another command can move**
 * between the moment the plan is resolved and the moment `run.started` is
 * appended (ADR-0044 D-C).
 *
 * Both are derived by one function from a projection, so the plan's reading and
 * the writer's replay answer the same question the same way, and the comparison
 * costs no I/O at all. Everything else a Run start depends on is immutable,
 * digest-pinned, revalidated by the engine, or deliberately observational — the
 * table in ADR-0044 D-B is the whole list, and it is the list.
 */
export interface RunAuthority {
  /**
   * Which accepted Project Profile governs. Its bytes decide the reviewed mode
   * and every command and worker binding, so one digest revalidates all of them.
   */
  readonly profileDigest: string;
  /**
   * The Case's latest Decision. Re-accepting a Case supersedes it, and that is
   * how a publication grant is withdrawn (`cases.ts`), so the grant carried by
   * this id is revalidated with it — a Decision is immutable once recorded.
   */
  readonly decisionId: string;
}

/** What one reading resolved: an immutable plan, or a Run that already landed. */
export type RunStartPlan =
  | { readonly kind: 'plan'; readonly plan: ResolvedRunPlan }
  | {
      readonly kind: 'already';
      readonly landed: RunState;
      readonly procedure: ResolvedDefinition<ProcedureDefinition>;
    };

export interface ResolvedRunPlan {
  readonly runId: string;
  /**
   * The first Run of this attempt's continuation chain (ADR-0039 D-G).
   * Immutable: it is derived from records that are already written, and today it
   * is always `runId` itself. It is what the candidate ref is a function of, and
   * what the candidate identity is anchored to, so that a continuation can never
   * mint a second candidate for one human grant.
   */
  readonly originRunId: string;
  readonly caseId: string;
  /** Immutable: an opened Case's record is never rewritten. */
  readonly caseRecord: Case;
  readonly signalId: string;
  /** Digest-pinned: the bytes that will run, and the digest the record will cite. */
  readonly procedure: ResolvedDefinition<ProcedureDefinition>;
  /**
   * The step half, closed and typed: what each step is, what it reads, what it
   * produces, what it may affect, and what a continuation does with it. It is
   * the only thing the executor loop reads about what to do (ADR-0045 D-A).
   */
  readonly compiled: CompiledProcedure;
  readonly checkDefinitions: ReadonlyMap<string, ResolvedDefinition<CheckDefinition>>;
  readonly briefs: ReadonlyMap<string, ResolvedBrief>;
  /** The reviewed binding this attempt runs under: its mode, and its command bounds. */
  readonly profile: ProjectProfile;
  readonly authority: RunAuthority;
  readonly resume: ResumePlan | null;
  /**
   * What each binding's reviewed worker declaration **asked for**, resolved
   * against the shipped catalog once, here, before any lock (ADR-0058 D-C).
   *
   * Empty for every Profile that declares none, which is every Profile before
   * this version existed. It is resolved in the plan rather than in the
   * delegation arm for the reason every other resolution is: a plan is one
   * immutable reading, and an arm that resolved its own would need the catalog
   * — a capability `DelegationStepPorts` deliberately does not hold.
   *
   * Nothing here is enforcement. The runner puts these values in the worker's
   * environment; the worker calls its own model on its own account, and no
   * record anywhere says what it ran on.
   */
  readonly workerModels: ReadonlyMap<string, RequestedWorkerModel>;
  /** Observational: read once, here, and recorded exactly as read (ADR-0044 D-E). */
  readonly sourceRevision: SourceRevision;
  readonly publish: PublishPreflight | null;
  readonly diffOut?: string;
}

/**
 * Resolve and judge everything a publish step depends on. It runs **before any
 * lock is taken**, from a lockless read, so a refusal leaves the ledger
 * untouched and nothing waits on it.
 *
 * ADR-0029 recorded a cost here: "one `ls-remote` happens inside the writer
 * lock". C3 **repairs** that rather than moving it — the whole preflight, the
 * network read included, now happens outside the lock entirely (ADR-0030 D-E).
 */
async function preflightPublish(
  ports: PublicationPorts,
  state: ProjectionState,
  decision: Decision | undefined,
  /**
   * The **origin** Run of the continuation chain, not this Run (ADR-0039 D-G).
   * For a fresh Run they are the same string; for a continuation they are not,
   * and a ref computed from *this* Run's id would be a second branch under one
   * grant.
   */
  originRun: string,
  /** The Case whose earlier Runs may hold an unreconciled reservation. */
  caseId: string,
  /**
   * The candidate this attempt **inherits**, when it is a continuation whose
   * origin already made one (ADR-0048 D-G). `null` for a fresh Run, which has
   * made nothing yet and can inherit nothing.
   *
   * It is what turns three refusals from "anything at this name refuses" into
   * "anything at this name that is not mine refuses" — and because the ref is a
   * pure function of an origin, "mine" is decidable by comparing refs.
   */
  inherited: { readonly ref: string; readonly commit: string } | null,
): Promise<PublishPreflight> {
  const ref = candidateRef(originRun);
  if (!decision) {
    throw new UsageError(
      'This Procedure publishes a candidate branch, and the Decision that authorises this Case ' +
        'could not be read. Nothing ran.',
    );
  }
  const grant = readPublishGrant(decision);
  if (!grant) {
    throw new UsageError(
      'This Procedure publishes a candidate branch and opens a pull request, and the Decision ' +
        `that authorises this Case (${decision.decisionId}) does not permit it. The permission is ` +
        'recorded before the Run and names the effect in words — it is never inferred from a ' +
        'Procedure, a flag, or a passing Check. Accept the Case again, granting it:\n' +
        '  continuity case accept <case-id> --reason <code> --may-publish\n' +
        'Nothing ran, and nothing was recorded.',
    );
  }

  // One human act, one published candidate (ADR-0030 D-H). Derived from the
  // ledger rather than stored: a publish step under this Decision that the
  // provider confirmed it holds. The hole this closes is narrow and real — a Run
  // that published and was then interrupted leaves the Case open, and a timer
  // would simply run it again.
  //
  // It is **not** in {@link RunAuthority}, and ADR-0044 D-C says why: the only
  // state in which a grant is spent and the Case is still open is a crashed
  // publish, and that is `C08`'s row rather than a window this session can close
  // without pre-empting the mechanism `C08` has to choose.
  // **A grant is spent by one candidate**, which is what ADR-0030 D-H always
  // meant and what ADR-0047's dated note said in words. The ref is the
  // candidate's name, so a recorded publication under **this** ref is this
  // chain's own candidate being finished, and finishing it is never a second
  // spend (ADR-0048 D-G). A fresh Run can never take this exception: its ref is
  // a function of an id nothing has ever used.
  const spent = publishedCandidateUnder(state, decision.decisionId);
  if (spent && spent.ref !== ref) {
    throw new UsageError(
      `The permission this Case's Decision (${decision.decisionId}) carries has already been ` +
        `used: Run ${spent.runId} published ${spent.ref}, and the provider confirmed it. A grant ` +
        'authorises **one** published candidate, so that a schedule can fire as often as it ' +
        'likes and Continuity still publishes once per human act. Publishing again is a new ' +
        'decision:\n' +
        '  continuity case accept <case-id> --reason <code> --may-publish\n' +
        'Nothing ran, and nothing was recorded.',
    );
  }

  const target = await ports.publication.resolveTarget();
  if (target.container !== grant.container) {
    throw new UsageError(
      `The Decision that authorises this Case permits publishing to ${grant.container}, and this ` +
        `repository’s remote resolves to ${target.container}. A grant is not portable to a ` +
        'repository the approver never saw. Accept the Case again from the repository you mean ' +
        'to publish to. Nothing ran, and nothing was recorded.',
    );
  }
  if (target.baseBranch === null) {
    throw new UsageError(
      'This repository’s HEAD is detached, so there is no branch to open a candidate against. ' +
        'The base is the branch the work was based on and is not configurable: opening a ' +
        'candidate against anything else would silently retarget the change. Check out the ' +
        'branch you mean, then start the Run. Nothing ran, and nothing was recorded.',
    );
  }
  ports.publication.assertPublishCredential();

  // **The base a candidate would be opened against, before anything is spent**
  // (ADR-0059 D-A, D-D). The sixth refusal, added on ADR-0029 D-H's own
  // governing sentence: everything knowable is checked before the worker runs.
  //
  // It is the preflight's **first provider read**, and that position is a design
  // outcome rather than a preference: it is the condition that makes every later
  // question moot, it is one read on every publishing Run, and it moves the
  // preflight's own reachability proof to its first read instead of its third. A
  // later session may not reorder it silently.
  //
  // **It refuses on absence and asserts nothing on presence** (D-B). A ref that
  // is there says only that a ref is there: whether this credential may open a
  // pull request is a gap no read from outside can close (ADR-0056 D-L), and
  // there is deliberately no branch below in which presence produces a claim. A
  // remote that could not be read is not an absent branch and refuses in
  // `remoteRefSha`'s own sentence, one layer down (D-C).
  if ((await ports.publication.baseBranchSha(target)) === null) {
    throw new UsageError(
      `This Run would open its candidate against ${target.baseBranch}, and ${target.host}/` +
        `${target.container} reports no ref at refs/heads/${target.baseBranch}. The base is the ` +
        'branch the work was based on and is not configurable: opening a candidate against ' +
        'anything else would silently retarget the change.\n' +
        'So Continuity stops here rather than after the work is done — it will not spend a ' +
        'worker’s minutes on an act whose only recorded destination it has just observed to be ' +
        'absent. You may start the Run from a branch this provider already holds, or put this ' +
        'branch there yourself; Continuity pushes no branch but the candidate, and never yours.\n' +
        'Nothing ran, and nothing was recorded.',
    );
  }

  // **The reservation** (ADR-0047 D-B and D-F). `publishedCandidateUnder` above
  // is right about every Run that recorded a publish step; this is the Run that
  // pushed and died before it could. The set is derived from the record and is
  // empty on every path that did not crash, so the normal cost of this block is
  // one projection walk and no provider read at all.
  //
  // It is asked here — after the pure refusals and after the target and the
  // credential, before the read below — because a reservation held by a named
  // prior Run is a more specific answer than a collision on a ref that is a pure
  // function of an id this Run has never used. Refusal precedence by layer
  // (ADR-0039 D-H) is preserved: nothing pure runs after anything that does I/O.
  //
  // **A continuation does not trip its own reservation.** The Run it continues
  // is exactly such a Run — that is what makes it a continuation — and the
  // reservation it holds is the one this attempt exists to settle, not one it
  // collides with (ADR-0048 D-G).
  const unreconciled = unreconciledCandidatesUnder(state, caseId).filter(
    (open) => open.ref !== ref,
  );
  if (unreconciled.length > MAX_RESERVATION_PROBES) {
    throw new UsageError(
      `This Case has ${unreconciled.length} Runs that made a candidate and never recorded what ` +
        `they did with it, and Continuity asks the provider about at most ${MAX_RESERVATION_PROBES} ` +
        'before it stops. That many interrupted publications is a state a person should look at ' +
        'rather than one a preflight should work through. Nothing ran, and nothing was recorded.',
    );
  }
  for (const open of unreconciled) {
    const held = await ports.publication.remoteRefSha(target, open.ref);
    if (held === null) continue;
    throw new UsageError(
      `Run ${open.runId} of this Case published ${open.ref} to ${target.host}/` +
        `${target.container} and its record does not account for what happened next. The ` +
        `provider still holds that branch, so the permission this Case's Decision ` +
        `(${decision.decisionId}) carries is already spent: a grant authorises **one** published ` +
        'candidate, and starting again here would put a second branch on somebody else’s server ' +
        'under one human act.\n' +
        (held === open.commit
          ? 'The branch carries exactly the candidate that Run verified.'
          : `The branch carries ${held.slice(0, 12)}, and that Run's candidate was ` +
            `${open.commit.slice(0, 12)}.`) +
        `\nThat Run is the one to continue, and continuing it spends nothing further:\n` +
        `  continuity run start --resume ${open.runId}\n` +
        'Publishing a different candidate is a new decision:\n' +
        '  continuity case accept <case-id> --reason <code> --may-publish\n' +
        'Nothing ran, and nothing was recorded.',
    );
  }

  // **This attempt's own name at the provider.** For a fresh Run, anything at
  // this ref refuses: the ref is a pure function of an id nothing has ever used.
  // For a continuation, the branch its origin pushed **is** this ref, carrying
  // this candidate's commit — that is the reservation being reconciled, and the
  // arm observes it again at the moment of acting. Anything else there is
  // somebody's, and it refuses (ADR-0048 D-G).
  const existing = await ports.publication.remoteRefSha(target, ref);
  if (existing !== null && existing !== inherited?.commit) {
    throw new UsageError(
      `The candidate branch this Run would ${inherited ? 'reconcile' : 'create'} already exists ` +
        `at ${target.host}/${target.container} (${ref})` +
        (inherited
          ? `, carrying ${existing.slice(0, 12)} rather than this candidate's ` +
            `${inherited.commit.slice(0, 12)}. Continuity never force-pushes and never replaces a ` +
            'branch it did not create, so the continuation refuses rather than reconciling ' +
            'against bytes that are not its own.'
          : ". The ref is a pure function of the origin Run's id, so this should be unreachable; " +
            'Continuity never force-pushes and never replaces a branch it did not create.') +
        ' Nothing ran, and nothing was recorded.',
    );
  }

  return {
    grant,
    target,
    baseBranch: target.baseBranch,
    ref,
    branch: candidateBranch(originRun),
    decisionId: decision.decisionId,
  };
}

/**
 * The Checks a Case declares, deduplicated by identity. The Run pins their
 * definition digests at start so it stays explainable after the definitions
 * evolve.
 */
function declaredChecks(caseRecord: Case): { checkId: string; version: string }[] {
  const seen = new Map<string, { checkId: string; version: string }>();
  for (const condition of caseRecord.completionConditions) {
    for (const check of condition.checks) {
      seen.set(`${check.checkId}@${check.version}`, {
        checkId: check.checkId,
        version: check.version,
      });
    }
  }
  return [...seen.values()];
}

export function assertProcedureChecksAreDeclared(
  procedure: ProcedureDefinition,
  resolved: ReadonlyMap<string, ResolvedDefinition<CheckDefinition>>,
): void {
  for (const ref of procedureCheckRefs(procedure)) {
    if (resolved.has(reviewedArtifactKey(ref.checkId, ref.checkVersion))) continue;
    throw new UsageError(
      `Procedure ${procedure.procedureId}@${procedure.version} evaluates ` +
        `${ref.checkId}@${ref.checkVersion}, which this Case does not declare as a ` +
        'completion Check. A Run may only verify what the Case declares.',
      'other',
    );
  }
}

/**
 * A Run at this id that has already **landed**.
 *
 * A `pending` Run has not landed and has not been swept, so there is nothing
 * honest to report about it yet — and reporting one was half of the defect
 * ADR-0034 D-K names. It is decided one step later instead: `withWriteSession`
 * sweeps before the body, so a dead Run is already `interrupted` when this is
 * asked again inside the session, and a live one refuses the run lock at exit 3
 * by name. Neither answer is available from a lockless read.
 */
export function landedRun(state: ProjectionState, runId: string): RunState | null {
  const existing = state.runs.get(runId);
  if (!existing) return null;
  return existing.execution === 'pending' ? null : existing;
}

/**
 * The two authority values, derived from one projection.
 *
 * `null` means this Case has no acceptance Decision, which the plan turns into
 * the refusal it always did. Under the writer lock it would mean the Case is
 * gone, and the comparison refuses.
 */
export function deriveRunAuthority(state: ProjectionState, caseId: string): RunAuthority | null {
  const profileDigest = state.profile?.digest;
  const decisionId = state.cases.get(caseId)?.decisionIds.at(-1);
  if (profileDigest === undefined || decisionId === undefined) return null;
  return { profileDigest, decisionId };
}

/**
 * Refuse a plan whose authority moved while it was being prepared.
 *
 * **The comparison is over what the plan depends on, not over what happened.** A
 * Profile re-accepted with identical bytes has an identical digest and does not
 * refuse: the mode and every binding are the ones the plan resolved. A
 * superseding acceptance that moves the bytes does refuse, and so does a second
 * `continuity case accept`, which is how a publication grant is withdrawn.
 *
 * It is deterministic, it appends nothing beyond the sweep the write session was
 * owed, and it happens before the run lock is taken and before the engine is
 * asked — the engine would otherwise report a Profile that moved to `observe` as
 * `mode-forbids-mutation` at exit **1**, a typed domain outcome, when the honest
 * answer is a stale plan at exit **2**.
 */
export function assertRunAuthorityUnmoved(
  planned: RunAuthority,
  now: RunAuthority | null,
  caseId: string,
): void {
  if (now === null) {
    throw new UsageError(
      `Case ${caseId} is no longer on this project’s record, so the attempt prepared for it was ` +
        'not started. Nothing was recorded.',
      'other',
      { caseId },
    );
  }
  if (now.profileDigest !== planned.profileDigest) {
    throw new UsageError(
      'The Project Profile was accepted again while this Run was being prepared, so the reviewed ' +
        'configuration this attempt was planned under is no longer the one that governs. What a ' +
        'Run may do — its mode, and the exact bounds of every command it runs — comes from the ' +
        'Profile that governs at the moment it starts, never from the one a preflight read. ' +
        'Nothing was recorded; start the Run again and it will be prepared under the Profile ' +
        'that governs now.',
      'other',
      { caseId, plannedProfileDigest: planned.profileDigest, profileDigest: now.profileDigest },
    );
  }
  if (now.decisionId !== planned.decisionId) {
    throw new UsageError(
      `Case ${caseId} was accepted again while this Run was being prepared, so Decision ` +
        `${planned.decisionId}, which this attempt was planned under, has been superseded by ` +
        `${now.decisionId}. A Run acts under the latest Decision on its Case — accepting a Case ` +
        'a second time is how a publication grant is withdrawn — so an attempt prepared under a ' +
        'superseded one does not start. Nothing was recorded; start the Run again and it will be ' +
        'prepared under the Decision that authorises the Case now.',
      'other',
      { caseId, plannedDecisionId: planned.decisionId, decisionId: now.decisionId },
    );
  }
}

/**
 * Resolve one immutable plan from **one reading** of the record.
 *
 * Until `C05` this preflight took two: `requireAcceptedProfile` replayed to
 * resolve the reviewed binding, and `readState` replayed again to read the Case.
 * Two replays are two moments, and a plan assembled across two moments is the
 * defect this session is about, in miniature (ADR-0044 D-A). One `ReadSession`
 * answers both, and every refusal below keeps the order it had.
 *
 * No lock is taken here, and none may be: everything judgeable without one is
 * judged before one is taken, because a refusal that waits for a lock is a
 * refusal that made somebody wait for nothing (ADR-0030 D-E).
 */
export async function resolveRunPlan(
  ports: RunStartPorts,
  input: StartRunInput,
): Promise<RunStartPlan> {
  return withReadSession(ports, async (session) => {
    const profile = session.profile;
    const opening = session.state;

    // Refusal 1, and the whole of what a resumption is bound to. A continuation
    // takes its Case and its Procedure version from the record of the Run it
    // continues; nothing about them is retyped, so nothing about them can drift
    // between what a person meant and what the record says (ADR-0034 D-E).
    let priorRun: RunState | null = null;
    let caseId: string;
    let procedureId: string;
    let procedureVersion: string;
    if (input.resumeRunId === undefined) {
      caseId = input.caseId;
      procedureId = input.procedureId;
      procedureVersion = input.procedureVersion;
    } else {
      priorRun = requireRunToResume(opening, input.resumeRunId);
      caseId = priorRun.record.caseId;
      procedureId = priorRun.record.procedureId;
      procedureVersion = priorRun.record.procedureVersion;
    }

    const procedure = await ports.definitions.loadProcedure(procedureId, procedureVersion);

    const openingCase = opening.cases.get(caseId);
    if (!openingCase) throw new UsageError(`Unknown Case: ${caseId}`, 'other');

    const checkDefinitions = new Map<string, ResolvedDefinition<CheckDefinition>>();
    for (const declared of declaredChecks(openingCase.record)) {
      checkDefinitions.set(
        `${declared.checkId}@${declared.version}`,
        await ports.definitions.loadCheck(declared.checkId, declared.version),
      );
    }

    // Refusals 3, 4, 7, 5 and 8, in that order, and the plan when none fires. It
    // is derived here — before the bound-command assertions, before any Brief is
    // resolved, and before anything is written — so that a Run whose Procedure
    // cannot be continued says so by name rather than by whatever else happens to
    // refuse first.
    const resume = priorRun
      ? deriveResumePlan({
          run: priorRun,
          procedure: { definition: procedure.definition, digest: procedure.digest },
          checkDigests: new Map(
            [...checkDefinitions.values()].map((resolved) => [
              `${resolved.definition.checkId}@${resolved.definition.version}`,
              resolved.digest,
            ]),
          ),
        })
      : null;

    // **The authority rule that makes the compiler's Check lookup total.** The
    // Case declares every Check the Procedure evaluates — it needs a Case, so it
    // is not the compiler's — and asking it here rather than further down is what
    // lets every compiled `check` step carry a real evidence source. The order it
    // moved within is layer 1, where refusal order is unspecified by design
    // (`invariant-matrix.md` §3).
    assertProcedureChecksAreDeclared(procedure.definition, checkDefinitions);

    // **One compiler, both Procedure kinds** (ADR-0045 D-A). Bound commands,
    // bound workers, the publish step's three rules and the whole dataflow, in
    // one call — re-judged at every Run and not only at acceptance, because a
    // later Profile version may have dropped a binding this Procedure still
    // references and a product-shipped Procedure is never accepted at all.
    const compiled = compileProcedure({
      definition: procedure.definition,
      commands: profile.commands,
      checks: (checkId, version) => checkDefinitions.get(`${checkId}@${version}`),
      consequence: 'so the Run cannot start',
    });

    // **What each binding's worker declaration asked for**, resolved once, here
    // (ADR-0058 D-C). This is the second of the two places a declaration meets
    // the catalog — the first is where the Profile was accepted — and it is
    // here for the reason every `worker_ref` refusal is re-judged at Run time:
    // a later build's catalog may have moved underneath what the accepted
    // Profile still names, and what was reviewed is what runs.
    const workerModels = resolveWorkerModels(
      profile.commands,
      (await ports.definitions.loadModelCatalog()).definition,
      'so the Run cannot start',
    );

    // Every Brief a delegation step names is resolved here, before the Run
    // record exists: a Brief that was never accepted, or whose bytes no longer
    // hash to the digest the acceptance recorded, refuses by name exactly as a
    // drifted Procedure does — and it refuses before anything is written
    // (ADR-0025 D-B). Driven from the compiled plan, so the map it builds is
    // complete for the steps that will run, by construction.
    const briefs = new Map<string, ResolvedBrief>();
    const delegates = compiled.steps.some((step) => step.executor === 'delegation');
    const publishes = compiled.steps.some((step) => step.executor === 'publish');
    // **The served surface's bound, held where a type cannot hold it alone**
    // (ADR-0057 D-C). A caller that passed no publication capability — the
    // served page, whose run capability has no publication member — is
    // refused a plan that publishes by name, before any lock, before a Brief
    // resolves, and before anything is written. The sentence is composed in
    // `publication.ts`, beside every other publish sentence. The refusal keys
    // on the Procedure's own declaration rather than on the grant's standing:
    // without a grant the engine would refuse the mutating Procedure anyway,
    // and with one it would publish, so nothing a page could start is lost.
    const providerCapability = ports.publication;
    if (publishes && providerCapability === null) {
      throw new UsageError(
        runFromPageRefusal(`${procedure.definition.procedureId}@${procedure.definition.version}`),
        'other',
        { procedureId, procedureVersion },
      );
    }
    for (const step of compiled.steps) {
      if (step.executor !== 'delegation') continue;
      const key = `${step.step.briefRef.briefId}@${step.step.briefRef.version}`;
      if (briefs.has(key)) continue;
      briefs.set(
        key,
        await ports.briefs.loadBrief(step.step.briefRef.briefId, step.step.briefRef.version),
      );
    }

    // The diff-capture target is judged before anything runs, so a refusal can
    // never arrive after a worker has already done its work.
    if (input.diffOut !== undefined) {
      if (!delegates) {
        throw new UsageError(
          `--diff-out names the file that receives the diff a delegated run observed, and ` +
            `${procedure.definition.procedureId}@${procedure.definition.version} has no delegation ` +
            'step. There is no diff to hand over.',
        );
      }
      await ports.workspace.assertCaptureTarget(input.diffOut);
    }

    // What this attempt runs against, read where every other child process now
    // runs: outside the lock. Observational, and ADR-0044 D-E is the argument.
    const sourceRevision = await ports.sourceRevision.read();

    const runId = ports.ids.next('run');
    const landed = landedRun(opening, runId);
    if (landed) return { kind: 'already' as const, landed, procedure };

    const authority = deriveRunAuthority(opening, caseId);
    const originSignalId = openingCase.record.signalIds[0];
    if (!authority || !originSignalId) {
      throw new UsageError(
        `Case ${caseId} has no acceptance Decision. Record one with ` +
          '`continuity case accept` before starting a Run.',
        'other',
      );
    }

    // Everything a granted publish step depends on, judged before the first step
    // executes, before `run.started`, and before any lock — so a Run that could
    // never publish fails having recorded nothing, and having waited for nothing.
    // The candidate identity's anchor, derived from the record before anything
    // depends on it (ADR-0039 D-G). For a fresh Run it is `runId`; for a
    // continuation it is the first Run of the chain, and that is what keeps one
    // human grant to one branch across an interruption.
    const origin = originRunId(opening, runId, resume?.resumesRunId ?? null);
    // What this attempt inherits rather than makes: the candidate its origin
    // already recorded. `null` for a fresh Run — and for a continuation of a
    // Procedure that does not publish, which resolves no preflight at all.
    const inheritedCandidate = [...(resume?.restored.values() ?? [])].at(0)?.candidate ?? null;

    const publish =
      publishes && providerCapability !== null
        ? await preflightPublish(
            { publication: providerCapability },
            opening,
            opening.decisions.get(authority.decisionId),
            origin,
            caseId,
            inheritedCandidate === null
              ? null
              : { ref: inheritedCandidate.ref, commit: inheritedCandidate.commit },
          )
        : null;

    return {
      kind: 'plan' as const,
      plan: {
        runId,
        originRunId: origin,
        caseId,
        caseRecord: openingCase.record,
        signalId: originSignalId,
        procedure,
        compiled,
        checkDefinitions,
        briefs,
        profile,
        authority,
        resume,
        workerModels,
        sourceRevision,
        publish,
        ...(input.diffOut === undefined ? {} : { diffOut: input.diffOut }),
      },
    };
  });
}
