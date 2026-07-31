import type { ProjectMode, ProjectProfile } from '@continuity/contracts/runtime';
import { canonicalJson, toRecord } from '@continuity/contracts/runtime';

import type { QueryPorts, RecordReadPorts } from '../capabilities.js';
import { UsageError } from '../errors.js';
import { assertModeSupported } from '../policy.js';
import type { DigestPort } from '../ports.js';
import type { AcceptedProfile, ProjectionState } from '../projection.js';
import { project } from '../projection.js';

/** The canonical digest of a profile's bytes — the same recipe acceptance pins. */
export function profileDigest(
  ports: { readonly digest: DigestPort },
  profile: ProjectProfile,
): string {
  return ports.digest.sha256(canonicalJson(toRecord(profile)));
}

/** The refusal a drifted profile earns: the same shape accepted Procedures have had since increment 5. */
export function profileDriftError(acceptedAt: string): UsageError {
  return new UsageError(
    `The Project Profile has changed since it was accepted on ${acceptedAt}, so it does not ` +
      'load. What was reviewed is what runs. Restore the accepted bytes, or review the change ' +
      'as a rescan: run `continuity init` to see the diff, then `continuity init --accept ' +
      '--reason <code>` to accept a new profile version.',
    'other',
  );
}

/**
 * Whether the reviewed configuration on disk is the configuration the record
 * accepted.
 *
 * - `current` — the file's bytes hash to the accepted digest.
 * - `interrupted` — the file holds a **previously** accepted revision, beside a
 *   newer accepted digest. That is not drift: the acceptance event is persisted
 *   before the file it authorizes, so a crash in that window leaves exactly
 *   this (ADR-0024 D-F). What governs is the accepted revision either way.
 *
 * There is no third value. Bytes matching no accepted revision are a human
 * edit and refuse by name; a missing file refuses too. Both happen before a
 * session exists.
 */
export type ProfileMaterialization = 'current' | 'interrupted';

/** Which accepted revision a session resolved, and what the record says about it. */
export interface AcceptedProfileIdentity {
  readonly profileId: string;
  readonly digest: string;
  readonly decisionId: string;
  readonly acceptedAt: string;
}

/** The identity of one replay: what was read, and how much of it there was. */
export interface LedgerIdentity {
  /** Accepted events. */
  readonly eventCount: number;
  /** Accepted transitions — one `append`, one line. A different fact, and both are stated. */
  readonly transitionCount: number;
  /** The high-water `seq` this session read. */
  readonly lastSeq: number;
}

/**
 * **One command's one look at the record** (ADR-0042 D-A).
 *
 * Before it existed, every read-only query replayed the ledger twice — once to
 * validate the Project Profile, once to answer — and a Studio page replayed it
 * once per object it rendered. Nothing said which moment an answer described.
 * A session says it: one replay, one resolved Profile, and every question in
 * the command answered from them.
 *
 * **What it is not.** It is not a cache: it is constructed at a command
 * boundary, used, and dropped, and {@link withReadSession} makes retaining one
 * an immediate defect rather than a slow staleness bug. It is not a second
 * store — the read model is still replay, with no SQLite and no snapshot file.
 * It is not authority for a write: a command that writes reads its own
 * authority freshly, as close to the act as it can (ADR-0030 D-E), and the
 * five reads that deliberately stay where they are are listed in ADR-0042 D-E.
 *
 * **The ports it carries are {@link QueryPorts}**, which is where `C03` said
 * this narrowing would happen and `C10` performed it (ADR-0049 D-D). Until then
 * the session carried the whole aggregate, so every query that received one
 * received the publication port, the command runner, the tracker and the writer
 * lock with it — a service locator inside the object built to end one. What is
 * left is the four ports a readout needs beside the projection: the definitions
 * a Run's executors are named by, the diagnostics summary, the evidence a Proof
 * cites, and the clock a rendered document is stamped with.
 */
export interface ReadSession {
  readonly ports: QueryPorts;
  /** One projection, from one replay. Every query in the command answers from it. */
  readonly state: ProjectionState;
  /** The accepted Project Profile that governs — the record's bytes, never the file's. */
  readonly profile: ProjectProfile;
  readonly profileIdentity: AcceptedProfileIdentity;
  /** Observed, never repaired: a read may say the file is behind, and may not fix it. */
  readonly materialization: ProfileMaterialization;
  readonly ledger: LedgerIdentity;
}

export interface ResolvedProfile {
  readonly profile: ProjectProfile;
  readonly identity: AcceptedProfileIdentity;
  readonly materialization: ProfileMaterialization;
}

/**
 * Read the reviewed binding, refusing a mode this version cannot honour and a
 * profile whose bytes match no accepted revision. Invariant 8, enforced rather
 * than described: after this, the only way to change reviewed configuration is
 * a reviewed rescan — a hand-edited, schema-valid profile stops loading.
 *
 * **It is pure, and that is the whole of `C03`'s change here** (ADR-0042 D-B).
 * Until 2026-07-30 this function also *repaired* an interrupted
 * materialization, writing `profile.json` without the writer lock, on read-only
 * paths, and said so: _"One write happens outside every write session,
 * deliberately"_ (ADR-0026 D-C, F3). The reasoning behind that write was sound
 * and is unchanged — the bytes are not a decision, refusing on a read path
 * would accuse a user of an edit the product itself made — but the write did
 * not have to be here. Resolution answers *which Profile governs*, and the
 * record answers that completely, because the acceptance carries the bytes it
 * accepted (ADR-0024 D-F). Finishing the file is a separate act, and it happens
 * under the writer lock, once, in `withWriteSession`.
 *
 * **The disk is read before the ledger**, and the order is deliberate. An
 * acceptance landing between the two reads leaves a file that is one revision
 * behind a newer record — which classifies as `interrupted` and resolves
 * correctly. The other order would leave a *newer* file beside an older record,
 * whose digest no replayed acceptance has yet recorded, and would refuse it as
 * a human edit. One order is benign and the other manufactures an accusation.
 */
export function resolveAcceptedProfile(
  ports: RecordReadPorts,
  state: ProjectionState,
  onDisk: ProjectProfile | null,
): ResolvedProfile {
  if (!onDisk) {
    throw new UsageError(
      'This project has no reviewed Project Profile. Run `continuity init` to review one, then ' +
        '`continuity init --accept --reason <code>` to accept it.',
      'other',
    );
  }
  assertModeSupported(onDisk.mode as ProjectMode);

  const accepted = state.profile;
  if (!accepted) {
    throw new UsageError(
      'A Project Profile exists on disk, but the ledger records no acceptance behind it. ' +
        'Reviewed configuration takes its authority from the recorded Decision, so this file ' +
        'is not honoured. Remove it and onboard again with `continuity init`.',
      'other',
    );
  }

  const identity = identityOf(accepted);
  if (profileDigest(ports, onDisk) === accepted.digest) {
    return { profile: onDisk, identity, materialization: 'current' };
  }

  // The acceptance event is persisted before the file it authorises, so a
  // crash in that window leaves the *previous* accepted revision on disk
  // beside a newer accepted digest. That is not drift: it is a projection this
  // product interrupted, and the record that authorized the write says exactly
  // what to write (ADR-0024 D-F). Reading it changes no configuration — the
  // human already accepted these bytes — and completing the file is somebody
  // else's job, holding the lock.
  if (isInterruptedMaterialization(ports, state, onDisk) && accepted.profile) {
    return { profile: accepted.profile, identity, materialization: 'interrupted' };
  }

  // Bytes matching no accepted revision are a human edit, and the human
  // decides. This refusal is unchanged.
  throw profileDriftError(accepted.acceptedAt);
}

/**
 * Whether the bytes on disk are a revision this project accepted **earlier**,
 * beside an acceptance whose own bytes are on the record.
 *
 * Three clauses, and all three are load-bearing. The bytes are **not** the
 * accepted ones — a current file is nothing to finish, and a predicate that
 * omitted this would have every write session rewrite an intact file and warn
 * about it. They match some **earlier** accepted digest, which is what tells an
 * interrupted write apart from a hand edit. And the acceptance carries its own
 * bytes, which is what makes the accepted revision reconstructible at all — the
 * one first-epoch acceptance each repository recorded carried a digest and no
 * bytes, and for it the completion rule has never applied.
 */
export function isInterruptedMaterialization(
  ports: RecordReadPorts,
  state: ProjectionState,
  onDisk: ProjectProfile,
): boolean {
  const accepted = state.profile;
  if (!accepted?.profile) return false;
  const digest = profileDigest(ports, onDisk);
  return (
    digest !== accepted.digest &&
    state.acceptedProfileDigests.has(digest) &&
    profileDigest(ports, accepted.profile) === accepted.digest
  );
}

function identityOf(accepted: AcceptedProfile): AcceptedProfileIdentity {
  return {
    profileId: accepted.profileId,
    digest: accepted.digest,
    decisionId: accepted.decisionId,
    acceptedAt: accepted.acceptedAt,
  };
}

/**
 * Open one read session, run the body, and close it.
 *
 * **A closed session answers nothing.** A fresh session per command is a
 * property of the composition root, and this is what makes it more than a
 * convention: a session that outlived its command throws on first access,
 * loudly, instead of quietly answering yesterday's question. Nothing in this
 * repository can reach one — every path that could is inside it.
 *
 * No lock is taken, nothing is swept, and nothing is written, which is why a
 * read succeeds while a Run executes.
 */
export async function withReadSession<T>(
  ports: QueryPorts,
  body: (session: ReadSession) => Promise<T>,
): Promise<T> {
  // The disk before the ledger; the order is argued at `resolveAcceptedProfile`.
  const onDisk = await ports.profiles.read();
  const replayed = await ports.ledger.replay();
  const state = project(replayed.events);
  const resolved = resolveAcceptedProfile(ports, state, onDisk);

  let open = true;
  const live = <T>(value: T): T => {
    if (!open) {
      throw new Error(
        'A read session was used after the command that opened it finished. A session is one ' +
          'command’s one look at the record; it is never retained, cached, or shared.',
      );
    }
    return value;
  };

  const session: ReadSession = {
    get ports() {
      return live(ports);
    },
    get state() {
      return live(state);
    },
    get profile() {
      return live(resolved.profile);
    },
    get profileIdentity() {
      return live(resolved.identity);
    },
    get materialization() {
      return live(resolved.materialization);
    },
    get ledger() {
      return live({
        eventCount: replayed.events.length,
        transitionCount: replayed.transitionCount,
        lastSeq: state.lastSeq,
      });
    },
  };

  try {
    return await body(session);
  } finally {
    open = false;
  }
}

/**
 * The reviewed binding a **write** command runs under, resolved before any lock
 * is taken (`invariant-matrix.md` §3: everything judgeable without a lock is
 * judged first). It is one replay and one resolution — the same session every
 * query opens, asked for one thing.
 *
 * A write command holds it only as a preflight. Authority that must be true at
 * the moment of acting is re-read there, not carried from here (ADR-0030 D-E),
 * and making that rule precise for `run.started` is `C05`'s work.
 *
 * **It takes {@link RecordReadPorts}, not {@link QueryPorts}** (ADR-0049 D-C).
 * Every write command begins here — the poll included — and a poll holds no
 * definitions, no diagnostics and no evidence store. So it performs the same two
 * reads and the same resolution {@link withReadSession} opens with, in the same
 * order, rather than opening a session it would ask one question of.
 */
export async function requireAcceptedProfile(ports: RecordReadPorts): Promise<ProjectProfile> {
  // The disk before the ledger; the order is argued at `resolveAcceptedProfile`.
  const onDisk = await ports.profiles.read();
  const replayed = await ports.ledger.replay();
  return resolveAcceptedProfile(ports, project(replayed.events), onDisk).profile;
}
