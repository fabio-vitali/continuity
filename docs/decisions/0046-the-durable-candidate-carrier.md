# ADR-0046: The Durable Candidate Carrier, and the Identity Two Later Sessions Must Share

- Status: **Proposed** (2026-07-31, awaiting the C07 completion report)
- Date: 2026-07-31
- Scope: consolidation session `C07` — **the exact candidate a delegated Run
  produced survives process death and the deletion of the standalone clone.**
  Three methods on `DelegatedWorkspacePort`, one optional object on
  `delegation_result`, one new path under `.continuity/`, five reason codes, and
  one bounded collector in the write session's prologue. **The event envelope
  moves from 0.9.0 to 0.10.0, additively, and ADR-0039 D-F predicted it.**
- Implements **ADR-0039 D-F** (the carrier: a single-commit git bundle inside
  `.continuity/`, and the nine concerns it must cover) at the identity fixed by
  **ADR-0039 D-G** (five parts, anchored to the origin Run of the continuation
  chain). Neither is re-opened here; this ADR records what building them taught.
- Depends on ADR-0045 D-A (the compiled plan is what the executor loop reads);
  ADR-0044 D-A and D-H (one plan from one reading, and the list of what may run
  under the writer lock, which artifact I/O may not join); ADR-0042 D-C (the
  write session's prologue is where a repair belongs, and a read performs none);
  ADR-0036 D-E (the candidate commit's only parent is the base revision);
  ADR-0035 D-B (the three carriers that were refused, and why this is a fourth);
  ADR-0034 D-B (a step is resumable exactly when everything a later step needs
  from it is on the record); ADR-0029 D-E (the candidate is committed at the
  moment the diff is observed); ADR-0025 D-C (the clone is Continuity's own
  directory, and it is destroyed); ADR-0030 D-B (`withWriteSession` sweeps before
  the body).
- **Answers half of review finding R3.** `C09` answers the other half.

## Context

**A delegated Run's candidate is a git commit that exists in one temporary
directory and nowhere else.**

`commitObserved` builds it in the standalone clone at the moment the diff is
observed (`runs.ts`, ADR-0029 D-E, ADR-0036 D-E): the observed tree, with the
base revision as its only parent, HEAD deliberately unmoved. The clone is
`mkdtemp` space; its path is never persisted; `dispose` removes it in the
`finally` of every Run, however the Run ends. The sha reaches the record only if
a publish step runs and records its `intent`.

So a Run interrupted between the delegation step and the publish step leaves
**no trace of the candidate at all** — not the commit, not its sha, not the bytes
it was made of. This session's first proof states that as a fact rather than a
worry: after a real delegated Run at the packed CLI, `git cat-file -e <sha>` in
the consumer repository fails, and the clone is gone.

That is why `resume-plan.ts:29-30` refuses a delegated Run's continuation **by
name**, and why build-order step 8 has been blocked on a decision rather than on
effort. Invariant 5 says a Run is a durable, **resumable** attempt. For the
principal flow it has never been true.

## D-A. What was reconstructed before anything was designed

ADR-0039 D-F was written by a session with no code in front of it. Four of its
sentences were checked against real git before this ADR was committed, and two of
them turned out to need saying differently.

| D-F says                                                          | What git does                                                                                                                                                                                                       |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A bundle can be made from the clone with the base as prerequisite | **Confirmed**, with one addition D-F did not mention: `git bundle create` needs a **ref**, not a sha, so the candidate commit gets one — and the ref it gets is the candidate ref D-G already defines (D-C below).  |
| Restoring reproduces **the identical commit sha**                 | **Confirmed.** Clone the consumer at the base revision, fetch from the bundle, and the sha, the tree and the parent are byte-identical. A bundle carries the object; it does not re-derive it.                      |
| "the bundle's own prerequisites are verified … before every use"  | **True, and it is not an integrity check.** `git bundle verify` on a bundle truncated to 200 of 487 bytes exits **0**: it reads the header and asks whether this repository holds the prerequisites. See D-F below. |
| Nothing enters the consumer's repository                          | **Confirmed.** The bundle is a file; the ref lives in the clone; the consumer repository is read with `cat-file -e` and cloned, and never written.                                                                  |

**Neither correction breaks a D-F concern**, so this session did not stop after
the design checkpoint. Both are recorded because the second one changes what
"verified" has to mean, and a reader of D-F alone would get it wrong.

## D-B. The carrier, and the nine concerns answered against the code

`.continuity/candidates/<sha256-hex>.bundle`, mode `0600`, created by the
delegation step, named by the ledger, verified before every use.

| Concern             | How this session answers it                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Authority**       | None. The artifact grants nothing and authorizes nothing. The ledger's `delegation_result.candidate` is the only thing that says an artifact belongs to a Run; a file no event names is an **orphan** (D-G).                                                                                                                                                                                                              |
| **Placement**       | `.continuity/candidates/`, created by Continuity, mode `0700`. Git-ignored — **not** by the line D-F predicted (D-E).                                                                                                                                                                                                                                                                                                     |
| **Atomicity**       | `git bundle create` writes a **staging file in the same directory**; the bytes are read back, hashed, `chmod 0600`, `fsync`ed, and `rename`d to `<hex>.bundle`. Persist before recording, so the only failure mode is an orphan file and never a ledger entry pointing at nothing. Every failure path unlinks the staging file.                                                                                           |
| **Retention**       | Needed while the Case that owns the origin Run is **open** (D-H). Everything else — an artifact the record has finished with, an artifact no record ever named, the residue of an interrupted write — is unlinked once it is older than a **24-hour grace**, which is load-bearing rather than kind (D-G).                                                                                                                |
| **Confidentiality** | Mode `0600`; directory `0700`. It holds the consumer's own source, produced by the consumer's own worker, on the operator's own machine, in a directory the operator already owns. **It appears on no surface in this session at all** — not in `explainRun`, not in Studio, not in the CLI readout, not in the demo. D-F bounds what may ever be shown to digest, size and identity; `C11` decides whether any of it is. |
| **Corruption**      | Three layers, in order, and the second is not the one D-F named (D-F below).                                                                                                                                                                                                                                                                                                                                              |
| **Quota**           | 64 MiB per artifact, 256 MiB per directory — **unmoved**, as adapter constants with the shape `maxPaths` and `timeoutMs` already have. Exceeding either fails the delegation step **closed**, through `failClosed`, never through a throw (ADR-0045 D-F). No Profile field, no schema move.                                                                                                                               |
| **Cleanup**         | `unlink`, and nothing more, in the write session that already sweeps abandoned Runs — **after its lock is released**, and bounded to **8** deletions per session. Never on a read path (D-H).                                                                                                                                                                                                                             |
| **Recovery**        | A fresh process reads the ledger, finds the identity, verifies the artifact, clones the consumer repository, checks the base revision, fetches the bundle, and holds the identical candidate commit. **Loss of the host is not covered and is not claimed.**                                                                                                                                                              |

## D-C. The identity, and the ref the artifact carries

ADR-0039 D-G fixes five parts. Four of them are recorded on the delegation step;
the fifth was already there.

| Part               | Where it now lives                                                    |
| ------------------ | --------------------------------------------------------------------- |
| `origin_run_id`    | `delegation_result.candidate.origin_run_id`                           |
| `candidate_commit` | `delegation_result.candidate.commit`                                  |
| `artifact_digest`  | `delegation_result.candidate.artifact.digest`, with `bytes` beside it |
| `base_revision`    | `delegation_result.workspace.base_revision` — unchanged, since 0.5.0  |
| `candidate_ref`    | `delegation_result.candidate.ref`                                     |

**The ref is recorded rather than re-derived, and that is the anchoring rule made
visible.** `candidateRef` is a pure function of a Run id, and a continuation is a
new Run with a new id — so a resumed publishing Run would compute a _second_ ref,
push a _second_ branch, and the `ls-remote` preflight would have no reason to
refuse it. One human grant, two branches. Anchoring the identity to the **origin
Run of the continuation chain** is what stops that, and writing the ref down at
the moment the candidate is made is what stops `C08` and `C09` from each deriving
it and disagreeing.

**The ref is also the ref inside the bundle**, and that is not decoration:
`git bundle create` requires a ref, so the artifact has to carry one, and giving
it the identity's own name makes the file self-describing. `git bundle
list-heads` on any stored artifact prints the candidate ref and the candidate
commit — the two halves of the identity, readable without the ledger.

**Today every Run is its own origin.** A Procedure with a delegation step refuses
continuation by name, so a Run that produces a candidate can never carry
`resumes_run_id`. `originRun` therefore returns the Run's own id, always, and a
proof says exactly that. The walk is implemented anyway, from the record alone,
because `C08`'s reservation and `C09`'s inheritance have to be the **same fact**
discovered once rather than two special cases.

One derivation site moves with it: `preflightPublish` computes the candidate ref
from the **origin** run id rather than the current one. Today that is the same
string. `C09` is when it stops being.

## D-D. The port: three methods on `DelegatedWorkspacePort`, and no new noun

The carrier needs a git repository, a temporary directory, and the consumer
root. `DelegatedWorkspacePort` already owns all three, and its adapter already
holds the one git spawner every child in this product goes through. So the
carrier is **three methods on the port that already exists**, not a fourth port
and not a new public noun:

```ts
storeCandidate(request: StoreCandidateRequest): Promise<StoredCandidate>;
restoreCandidate(request: RestoreCandidateRequest): Promise<DelegatedWorkspace>;
collectCandidates(request: CollectCandidatesRequest): Promise<number>;
```

`C10` narrows this surface, so nothing is added that is not used:
`storeCandidate` is called by the delegation arm, `collectCandidates` by the
write session's prologue, `restoreCandidate` by the proofs that make the exit
gate decidable and by `C09`.

**`restoreCandidate` is the one that is proven rather than wired**, and saying so
is the honest report. The exit gate is "a fresh process reconstructs the exact
candidate after all temporary workspace state is gone"; landing the write half
alone would land an artifact nobody had shown to be sufficient, which is the one
thing that gate refuses. It is called by the whole-loss proof, the four restore
refusals and the substitution proof, and by nothing in the production path until
`C09` — because `resume-plan.ts`'s allowlist does not move in this session and a
delegated Procedure still refuses continuation by name.

## D-E. The directory ignores itself, because the file D-F named cannot reach a consumer that already exists

ADR-0039 D-F says the artifact is "git-ignored by a line `C07` adds to
`.continuity/.gitignore`". **That line would reach no existing consumer.**

`.continuity/.gitignore` is written **if absent and never rewritten** (increment
11), its bytes are frozen, a test pins them, and a second test proves the product
yields the file entirely to a consumer that wrote its own
(`storage.test.ts`). Every consumer that has ever run `init --accept` — this
repository and Nestfolio among them — carries the 2026-07-22 bytes, committed.
Adding a line to the template would produce two populations: new consumers with
the rule, every existing consumer with `.continuity/candidates/` showing up
untracked in `git status` forever.

**So the directory ignores itself.** When Continuity creates
`.continuity/candidates/` it writes `.continuity/candidates/.gitignore`
containing `*`, which matches every file in the directory including the ignore
file itself. Verified against real git: `git status --porcelain
--untracked-files=all` reports nothing, and `git check-ignore -v` attributes both
the bundle and the ignore file to that one line.

Three properties follow, and each is better than the line D-F predicted:

- **every consumer gets it**, old and new, because the rule is created with the
  directory rather than with the project;
- **the frozen template does not move**, so the constant, its pinning test, and
  the "yielding means yielding" behaviour are all untouched;
- **a consumer who owns their own `.continuity/.gitignore`** — which the product
  explicitly permits — is covered too, which the template line could never have
  managed.

This is a deviation from D-F's **mechanism** and a strict satisfaction of D-F's
**concern**. D-F's placement rule — inside `.continuity/` and nowhere else, so
"writes nothing outside `.continuity/`" is untouched — is unchanged.

## D-F. Corruption is three layers, and `git bundle verify` is only one of them

D-F says "the recorded SHA-256 is verified, and the bundle's own prerequisites
are verified, before every use". Both happen. They are not enough on their own,
and the reconstruction is what showed it: **a bundle truncated to 200 of its 487
bytes passes `git bundle verify` with exit 0.** That command reads the header and
answers _can this repository use this bundle_ — it does not read the pack.

So a restore verifies three things, in this order, and each has its own refusal:

| Layer                       | Question                                                      | Refusal                           |
| --------------------------- | ------------------------------------------------------------- | --------------------------------- |
| 1. The file                 | Does the artifact the record names exist?                     | `candidate-artifact-missing`      |
| 2. The bytes                | Do they hash to the digest the record pinned?                 | `candidate-artifact-altered`      |
| 2b. The consumer repository | Is the recorded base revision still here?                     | `candidate-base-revision-missing` |
| 3. The unbundling           | Does git accept the pack, and is the result the recorded sha? | `candidate-artifact-unverifiable` |

Layer 2 is the integrity answer and layer 3 is the usability answer, and they are
different facts about different failures: layer 2 says _something changed the
file after it was recorded_; layer 3 says _what was recorded was never a usable
bundle_, which is the more alarming of the two and would point at the creation
path or the disk rather than at a later writer. Layer 2b is not about the
artifact at all — it is about the repository the artifact is a delta against —
and it refuses **before** any clone is made, so a missing base produces a refusal
rather than a partial restore.

The fetch uses a forced refspec and the restored sha is compared with the
recorded `commit`, which is what makes layer 3 total: a bundle whose pack decodes
to something other than the recorded candidate is refused by the same code that
refuses one that does not decode at all.

## D-G. The orphan, and what a reader of the directory sees that a reader of the ledger does not

**An artifact the ledger does not name grants nothing, authorizes nothing, and is
collectable.** That is the sentence that decides whether this is an artifact or a
state channel, and here is what it means concretely.

The order is fixed: **the bundle is written, then the delegation step is
appended.** A process killed between the two leaves a file at a content-addressed
name that no `delegation_result.candidate` mentions. A reader of the directory
sees a `.bundle`. A reader of the ledger sees a Run that started, a delegation
that was never recorded, and no candidate anywhere. **The ledger's reader is
right**: nothing authorizes that file, no continuation may restore from it, and
`C08` may not reserve a grant against it. The file is an orphan.

The reverse order would have been the unrecoverable one — a ledger entry naming
an artifact that does not exist — which is exactly why D-F fixed this one.

**The 24-hour grace is load-bearing rather than kind, and the reason is the
record.** An accepted event is immutable and names its artifact by digest
forever. Collection runs in every write session, and a Run performs many — so
without a grace, the artifact of a Run that succeeded would be unlinked in the
very session that completes its Case, and the ledger would end that command
naming a file that had already gone. **"The record points at nothing" would be
the ordinary case rather than the exceptional one**, which is precisely the state
D-F's atomicity clause exists to make impossible. D-F's own stated reason — that
it leaves a crash diagnosable — is true as well, and so is a third: it is what
makes it safe for a collector to run on the write path at all.

This was found rather than designed. The first implementation released a claimed
artifact the moment its Case completed, and the packed-CLI proof caught it: a
successful publishing Run left a ledger naming a digest and a directory holding
nothing.

Nothing in this session ever treats an orphan as authorized, because nothing in
this session restores from anything but a recorded identity: `restoreCandidate`
takes the identity as its input and verifies the digest against it. There is no
path that scans the directory looking for something usable, and there is nowhere
for one to be added.

## D-H. Retention, and the collector that never runs on a read

**The retention rule, as one sentence:** an artifact is needed while the Case
that owns its origin Run is open.

That is derived from the projection, purely, by `application/candidates.ts`,
which walks recorded delegation steps and answers with the digests something
still needs. The collector's rule is then one line, and everything on disk falls
into exactly two classes:

| On disk       | The collector                      |
| ------------- | ---------------------------------- |
| in `retain`   | keeps it, whatever its age         |
| anything else | removes it if older than the grace |

**Retention deliberately does not distinguish an orphan from a finished
artifact.** They are identical in the only way a collector cares about — nothing
needs either — and treating them alike is what keeps the rule to one line.
Authorization is a different question with a different answer, and D-G is it:
`restoreCandidate` takes a **recorded identity**, so there is no path from "a
bundle is in the directory" to "a Run may use it" for either kind.

**Why "the Case is open" is sufficient for what `C08` and `C09` need**, argued
rather than asserted. A publish step is the last step of its Procedure and
`run.completed` follows it; `case.completed` follows that. So a publication that
crashed mid-way leaves the Run interrupted, `case.completed` unwritten, and the
Case open — retained. A publication that was recorded is reconciled by
construction, and its Case may complete. There is today no state in which a Case
is completed and a publication under it is unreconciled. `C08` introduces
reconciliation state, and this predicate is the one place its second clause goes.

**The collector runs in `withWriteSession`, after the lock is released, and never
on a read path.** ADR-0039 D-F said "at the start of a write session"; running it
at the end is better on two counts and worse on none.

- **`C05` banked a proof that the whole workspace port is unreachable while the
  writer lock is held** (`run-authority.test.ts`'s `FORBIDDEN_PORTS`). A collector
  in the prologue would have widened that to "unreachable except one method" — an
  opening this program exists to close rather than to make.
- **The session's final state already contains whatever it just appended**, so an
  artifact a session claims is claimed before the collector ever looks at it.

Nothing is lost by moving it, because the collector needs no lock: it unlinks
with `force`, which is idempotent between processes, and one Run at a time is the
run lock's job. And the read-path rule is untouched — `C03` and `C04` banked "a
read appends no event and writes no file" at read/write granularity, and a
collector reachable from a query would break a proof this program already holds.

It is bounded to 8 deletions per session, so a backlog drains over successive
commands and never in one burst, it cannot fail a transition, and it returns
immediately when the directory does not exist — which is every consumer that has
never published.

## D-I. What the delegation step does now, and what it does when it cannot

One block in the delegation arm changes. Today:

> commit the observed tree when the Procedure publishes and the worker changed
> something.

After:

> commit the observed tree, **bundle it, and record the identity on the step**.

The ordering inside the arm is fixed by three constraints that only admit one
arrangement: `candidateCommitMessage` reads the observation, so the observation
is built first; the commit's sha is part of the identity, so the commit comes
before the identity; and the artifact must be persisted before the event that
claims it, so the bundle comes before the append.

**Creation failures fail the Run closed, and the step is still recorded.** A cap
exceeded, a directory that cannot be written, an interrupted write — each of them
records the delegation step with its true observation and **no** `candidate`, then
calls `failClosed('candidate-artifact-not-stored', …)`. That is the shape the
boundary refusal in the same arm already has, and it is right for the same
reason: the observation is true and a person needs to see it, and the Run must
not continue to a publish step with a candidate that has no durable form. A
`UsageError` may escape only before the Run record exists (ADR-0045 D-F), and
none escapes here.

**One code for all four creation failures, four codes for the four restore
refusals**, and the program's own matrix is why: the creation rows are decided by
"step status; ledger; the directory's contents", and the restore rows are decided
by "the refusal's reason code". Splitting quota from permission would put an
operational condition into product truth for no reader's benefit; merging any two
restore refusals would make a row of the matrix undecidable by the observable it
names.

## D-J. The contract move, and every historical version still decoding

`delegation_result` gains one optional object:

```json
"candidate": {
  "producer": "runner",
  "origin_run_id": "run-…",
  "commit": "<40–64 hex>",
  "ref": "refs/heads/continuity/candidate/run-…",
  "artifact": { "kind": "git-bundle", "digest": "sha256:…", "bytes": 487 }
}
```

It is reachable from `envelope_run_step_completed`, whose `schema_version` is
version-ranged, so the rule ADR-0025 fixed applies exactly as it did at 0.7.0,
0.8.0 and 0.9.0: **purely additive, so no shape freezes and every writable range
widens once more.** The envelope moves **0.9.0 → 0.10.0**. Every event written at
0.1.0 through 0.9.0 stays valid and stays exactly what it was; no ledger is
converted; the one existing seam stays one. A fixture decodes one event of every
historical version and proves it.

`absent` means what it has always meant and one thing more: this delegation
produced no candidate — because the Procedure declares no publish step, or the
worker changed nothing — **or** it ran before this field existed. Both are facts
about the record rather than about the work.

`reason_code` gains **five** values in `common.schema.json`. That enum is not
version-ranged and its extension is not an envelope move; increment 27 set the
precedent when it added `change-missing` and `change-out-of-scope` without moving
a version. Observation 9 of this session's handoff asked for a decision rather
than a default, and D-F and D-I are it.

`current-architecture.md` §9's Event-envelope row moves to 0.10.0. Its source is
already in `CONTRACT_SOURCES`, so the claims check verifies the new number
without a new entry, and no new row is added.

## The §6 matrix, row by row

The program wrote `C07`'s thirteen rows before this session started. None is
removed.

| Row                                      | Disposition                                                                                                                                                                                                                        |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kill after the bundle, before the append | The file exists; no `delegation_result.candidate` names its digest; nothing needs it; and no restore is possible, because there is no recorded identity to ask for. The collector leaves it inside the grace and removes it after. |
| Kill after the append                    | The identity is on the record and a fresh adapter restores from it.                                                                                                                                                                |
| Restore: alter one byte                  | `candidate-artifact-altered`, before any clone is made.                                                                                                                                                                            |
| Restore: truncate the bundle             | `candidate-artifact-unverifiable` — and the proof records the **truncated** bytes' digest, so layer 2 passes and layer 3 is the one that speaks (D-F).                                                                             |
| Restore: delete the bundle               | `candidate-artifact-missing`; the delegated work is redone, exactly as today.                                                                                                                                                      |
| Restore: the base revision is gone       | `candidate-base-revision-missing`, before any clone: a refusal, not a partial restore.                                                                                                                                             |
| Creation: per-artifact cap               | The step is recorded, the Run fails closed at `candidate-artifact-not-stored`, no publication, no `.bundle` at a content-addressed name.                                                                                           |
| Creation: directory-total cap            | Same.                                                                                                                                                                                                                              |
| Creation: permission denied              | Same.                                                                                                                                                                                                                              |
| Creation: interrupted atomic write       | Only a staging file exists; no `.bundle` at a content-addressed name; the staging file is itself collectable after the grace.                                                                                                      |
| Full loss                                | A real delegated Run at the packed CLI, the clone disposed by the Run itself, and a fresh process holding the identical commit sha.                                                                                                |
| Substitution                             | A consumer-controlled ref at the candidate ref's own name, carrying a different commit, does not survive the forced refspec and the sha comparison.                                                                                |

## Fail-first proofs, in order

The handoff fixes the order, and the whole-loss proof is first because it is the
premise.

1. **The whole loss.** In consumer scenario `o` — a real delegated, verified,
   publishing Run at the packed CLI against a fixture provider — assert that the
   consumer repository cannot name the candidate commit and the clone is gone
   (true before and after; it is what makes the artifact necessary), that
   `.continuity/candidates/` holds a bundle whose digest the ledger names, and
   that a **fresh process** reconstructs the identical sha. **Red on the baseline:
   there is no directory, no artifact, and nothing on the record to name one.**
2. **The two kill points**, with a deterministic seam rather than a signal: an
   append that throws between the bundle and the event.
3. **The four restore refusals**, against real git and real files.
4. **The four creation failures**: two caps and a permission denial at the
   adapter, and the delegation step failing closed at the application, through a
   workspace double that refuses.
5. **Substitution.**

## Explicit non-goals

No machine-to-machine replication, cloud artifact service, private Git state
repository, general evidence-retention platform, or promise of recovery after
loss of the host. No continuation work (`C09`) — **`resume-plan.ts`'s allowlist
does not move**, and a delegated Procedure still refuses continuation by name. No
publication reconciliation (`C08`): this session lands the identity and nothing
about how a reservation is held. No narrowing of `ApplicationPorts` (`C10`), no
typed explanations (`C11`), no shared reviewed-artifact mechanics (`C12`). No new
executor kind. No SQLite, supervisor, queue, daemon, scheduler, reaper, MCP,
plugin, generic Effect Broker, or provider generalization. No new Profile field
and no schema move for a limit. No scenario porting — the backlog is guard 19's
list. **No provider write of any kind.**

## Consequences

### What is true after this session

**The exact candidate a delegated Run produced survives process death and the
deletion of the standalone clone.** It is proven where it matters most: consumer
scenario `o` runs a real delegated, verified, publishing Run at the packed CLI
against a fixture provider, the Run disposes its own clone before it returns, and
a **separate OS process** — given the consumer's path, the recorded digest and
the recorded ref, and nothing else — reconstructs the identical commit sha and
the identical tree.

| Proof                                                     | On the baseline                                             | Now                                                                        |
| --------------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------- |
| A publishing delegated Run leaves a durable candidate     | Nothing at all: no directory, no artifact, no record of one | One `.bundle` at its own digest, mode `0600`, named by the delegation step |
| A fresh process reconstructs it (packed CLI)              | Impossible; the commit exists nowhere                       | The identical sha and the identical tree                                   |
| A fresh adapter restores it (real git)                    | No such method                                              | The identical sha, the identical tree, the base as its only parent         |
| One altered byte                                          | —                                                           | `candidate-artifact-altered`, before any clone                             |
| A bundle git cannot use, digest intact                    | —                                                           | `candidate-artifact-unverifiable`                                          |
| A deleted artifact                                        | —                                                           | `candidate-artifact-missing`; the work is redone                           |
| A base revision that has left the repository              | —                                                           | `candidate-base-revision-missing`, before any clone                        |
| Either cap, or a directory that cannot be written         | —                                                           | The step is recorded, the Run fails closed, nothing is published           |
| A consumer-controlled ref at the candidate ref's own name | —                                                           | Does not stand in; the restored workspace holds the recorded commit        |

**The numbers.** `pnpm test:consumer` is **693/693**, up from the 686 floor
`C01` set; the tap lane is **715**, up from 686, and `pnpm test` is green across all seven nx projects. `pnpm demo` is **1,562 lines at
the baseline and 1,562 at this branch, and after normalizing identifiers,
digests, timestamps, ports, paths, pids and durations the diff is empty** — the
normalizer was validated first by running the baseline twice and requiring the
two normalized captures to be identical, and it caught one rule it needed (the
narration abbreviates a digest to sixteen characters and an ellipsis). Guards stay
at **nineteen**; `pnpm test:runner-arc` is 65/65 across seven branches;
`pnpm test:e2e` and `pnpm build` are green. **One contract version moved**, named
in D-J, and `pnpm contracts:check` reporting it is the intended result.

**The complexity delta.** `ApplicationPorts` still has 23 members; the
`DelegatedWorkspacePort` grows from 7 methods to 10, which `C10` will narrow.
Reason codes go from 25 to **30**, and D-F and D-I argue each of the five against
the matrix row that needs it. One new internal module
(`application/candidates.ts`, 90 lines, pure). One new path under `.continuity/`.
Full ledger replays per command: **unchanged** — the collector reads the
projection the write session already holds. **The measured cost of collection is
3.4 microseconds per write session** when the directory does not exist, which is
every consumer that has never published, so a Run performing eight write sessions
pays 28 microseconds; the demo is 82.65 s at the baseline and 82.80 s here, which
is noise. Observation 5's measurement obligation is discharged with that number.

**Invariant 5 is what this session exercises, in the half it has never held —
and only half of that half.** The artifact exists, it is verified, and it is
provably sufficient. **Nothing continues from it**: `resume-plan.ts`'s allowlist
did not move, and a delegated or publishing Procedure still refuses continuation
by name. It demonstrates no other invariant; invariant 7 is still never
demonstrated.

### What remains false

**R3 is half answered.** `C09` answers the other half, and only then may
build-order step 8 be marked landed. **R2 and R5 are untouched.** R6 stays half
answered by `C06`. V1 is still only started: **41 bespoke scenario drivers
remain**. P1, P2 and P3 stay proposed until `C14`.

**`restoreCandidate` is proven and not wired.** It is called by this session's
proofs and by nothing in the production path, because the only production caller
is a continuation and continuations of delegated Procedures refuse by name. That
is `C09`'s. Landing the write half alone would have landed an artifact nobody had
shown to be sufficient, which is what the exit gate refuses.

**Nothing shows the artifact on any surface.** Not `explainRun`, not Studio, not
the CLI readout, not the demo — which is why the demo diff is empty. D-F bounds
what may ever be shown to digest, size and identity; whether any of it is shown is
`C11`'s.

**Loss of the host is not covered and is not claimed.**

### Deviations from the design checkpoint

1. **The collector runs after the write session's lock is released, not in its
   prologue.** ADR-0039 D-F says "at the start of a write session"; `C05` banked a
   proof that the **whole** workspace port is unreachable while the writer lock is
   held (`run-authority.test.ts`'s `FORBIDDEN_PORTS`), and a collector in the
   prologue would have widened that to "unreachable except one method". Moving it
   to the end also means the session's final state already contains whatever it
   just appended. D-H carries the argument.
2. **Retention lost a distinction, and the packed-CLI proof is what found it.**
   The design had three classes — needed, finished, orphan — and released a
   finished artifact at once. Scenario `o` then failed with the ledger naming a
   digest and the directory holding nothing: an accepted event names its artifact
   forever, so collecting the instant a Case completes makes "the record points at
   nothing" ordinary rather than exceptional, which is the state D-F's atomicity
   clause exists to prevent. One rule now — keep what the record needs, unlink
   everything else once it is older than the grace — and an orphan and a finished
   artifact are treated identically, because authorization is answered elsewhere.
3. **The program's `C07` matrix has twelve rows, not thirteen.** The handoff says
   thirteen twice. The rows are listed and satisfied above; none was removed, and
   the count is the only thing that was wrong.
4. **The truncation proof records the truncated bytes' own digest.** Written as
   the matrix implies — truncate and keep the recorded digest — it would have been
   the same proof as "alter one byte", because truncation changes the bytes. D-F
   explains why that would have left layer 3 untested, and D-A records what `git
bundle verify` actually does.
5. **`candidateRetention` returns one list rather than two.** The design had it
   answer with both "every digest the record names" and "the subset it needs"; the
   first became unused in production the moment retention collapsed to one rule,
   and a returned field nothing reads is the shape this repository removes. The
   orphan property is asserted directly over the events, which is the record and
   therefore the authority.
6. **Checkpoints 4, 5 and 6 are one commit.** Creation, restore and collection are
   what make the whole-loss proof green together, and committing them apart would
   have meant committing a tree with a proof failing for a reason already
   answered — the same judgment `C04`, `C05` and `C06` recorded.
7. **One assertion stayed red for three checkpoints in a lane this session was
   not reaching for.** `apps/continuity/src/cli.test.ts` pins the envelope version
   a fresh Run writes, and `apps/` runs only under `pnpm test` while
   `pnpm test:tap` covers `packages` and `tools`. **That is finding V2's lane
   overlap seen from its other side**: the recorded problem is that 29 files run
   twice, and the cost that actually bit here is that some files run _once_, in
   the lane a session working on packages does not habitually run. `C13` owns the
   lane assignment; the observation is recorded rather than acted on.
