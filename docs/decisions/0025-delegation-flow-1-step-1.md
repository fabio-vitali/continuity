# ADR-0025: Delegation — Flow 1, step 1

- Status: **Proposed** (2026-07-27, awaiting the increment-17 completion report)
- Date: 2026-07-27
- Scope: increment 17 — **delegation**, the core spec's §6 step 1, in its
  minimal form. A coding agent the consumer declares runs in a standalone clone
  Continuity makes and destroys, against a digest-pinned Brief a human accepted;
  Continuity observes the workspace diff itself rather than asking; the
  consumer's declared tests then run **in that clone**; and the declared Checks
  are the only thing that decides. Exit is an observation. Nothing is applied,
  pushed, or merged.
- Supersedes nothing. Extends ADR-0024 (the format revision), whose reserved
  `delegation` executor this record defines, and marks it Accepted.

## Why this increment exists, and what fired it

The core spec's deferral ledger (§7) says entry 4's trigger is **owner-fireable
— a product decision, not an external event**, and ADR-0024's own candidate list
said in as many words that "Flow 1 starts when the owner starts it, in those
words". On 2026-07-27 Fabio said it: _"you can start the delegated-run loop."_
The increment-17 design session had been briefed to build the runner's hermetic
arc proof; that brief was superseded by the owner's decision, and the arc proof
is re-filed as increment 18's first candidate with its full design preserved.

This is the first time Continuity runs work it did not specify line by line.
Every guarantee that makes that tolerable was already built — versioned
Procedures, accepted artifacts pinned by digest, the human-floor Decision,
Checks as the only verdict, the source revision a Run names, process-group
control — and this increment assembles them rather than inventing new ones.

## Decision

### D-A. The worker is a reviewed bound command

_To be completed at checkpoint 3._

### D-B. The Brief: the ninth noun

_To be completed at checkpoint 2._

### D-C. The workspace, and where the tests run

_To be completed at checkpoint 3._

### D-D. Exit is an observation; the Checks are the only verdict

_To be completed at checkpoint 3._

### D-E. The diff is Continuity's observation, and producer identity

_To be completed at checkpoint 3._

### D-F. The boundary observation

_To be completed at checkpoint 3._

### D-G. Cancel basics

_To be completed at checkpoint 3._

### D-H. C3 stays cut, with a sharpened trigger

_To be completed at checkpoint 7._

### D-I. The proof in the chain

_To be completed at checkpoint 5._

### D-J. The first real delegated run — authorized, performed once, recorded here

**The ask, and the answer.** Asked once, in plain words, after the whole
hermetic chain was green: whether to spend one real delegated run against
Nestfolio with his own coding-agent CLI, and which binding to declare. Fabio
answered **"Yes, with Claude Code"** on 2026-07-27. Continuity named nothing:
the CLI, the flags, and the model in them are the consumer's own script.

**Nestfolio's four preparatory acts**, each committed locally in its own tree by
this session acting as its authorized contributor, none pushed or tagged:

- `11e4888e` — one declared worker script in `package.json`
  (`"delegated-worker": "USER=$(id -un) claude -p --permission-mode acceptEdits --model sonnet"`),
  the committed Brief `.continuity/briefs/project.document-level1-core.1.0.0.brief.md`,
  and the committed delegation Procedure
  `.continuity/procedures/project.delegate-then-verify-level1.1.0.0.procedure.json`;
- `a4a860e0` — the superseding accepted Profile binding `delegated-worker`
  beside the untouched role-named `test` binding, plus the three acceptance
  transitions for the Profile, the Brief and the Procedure. Captured from a
  disposable tracked-bytes copy and committed by hand, the increment-13 shape:
  the product wrote none of it into the tree. Seam checked before the hand
  committed — the captured ledger begins byte-exactly with the committed
  40-event prefix and appends `seq` 41–46 without a gap.

**The environment finding, which the real path produced and the hermetic chain
could not.** The reviewed `env_allowlist` a bound command carries is the
scanner's three variables — `PATH`, `HOME`, `LANG` — and under exactly those,
Claude Code refused: _"Failed to authenticate: OAuth session expired and could
not be refreshed."_ Bisected: it needs **`USER`**. No bound was widened and no
surface was added. The consumer's own script derives it — `USER=$(id -un)` —
which needs nothing but `PATH`. That is the honest resolution and it is worth
being explicit about what it does and does not mean: the allowlist bounds what
Continuity **hands over**, and it never was a containment boundary; a script
that can run `id` can compute anything it likes. §9 says as much already. What
the episode does show is that **no surface exists for a consumer to review a
different `env_allowlist` for a worker binding** — `--bind-command` yields the
scanner's defaults and nothing else. Filed for increment 18.

**The ninth recorded run, and the first delegated one — recorded verbatim.**
Driven by hand from outside this repository (nothing here encodes a path into a
consumer; guard 1 stays at zero exceptions), in the same shape every recorded
act has used since increment 10: a disposable copy of the tracked bytes at
HEAD, the packed binary in a sidecar, the arc driven through that binary alone.

```text
  source HEAD: a4a860e0eefdeed41e2394b51c40b8d9c2697c04
  source working tree: clean
  tracked files at HEAD: 3751
  rescan against the committed acceptance: no change
  Signal: accepted — sig-2ec6f914e75d
  Case: case-c9a5fc710a53, accepted by the per-run human-floor Decision

  exit 0, wall clock 122.5 s
  execution succeeded; verification passed. Run run-e593cfb8d95a
  source revision the Run names: {"head":"f014ec32d8e1bc775d5ccfd992906391f729c3d8","dirty":true}

  the delegation step:
    worker_ref: delegated-worker
    brief: project.document-level1-core@1.0.0 sha256:20932a7d529896883ba7c37f125664ce5fe5df9524d01fe18576efbb1ed6135c
    workspace: standalone-clone, workspace-isolation-not-a-security-boundary
    base revision: f014ec32d8e1bc775d5ccfd992906391f729c3d8
    exit 0, signal null, timed out false, 119492 ms
    worker stdout: 612 bytes, producer worker, sha256:6d4b62125434e1630c0aeb8422401de39baa08c1bb32eb9b22f1294351e1af07
    worker stderr: 0 bytes, producer worker
    runner-observed diff: 1 file(s), +22 -0, producer runner
      changed paths: continuity/level-1/src/core.mjs
      patch evidence: sha256:842930f882df3662fd1807458c584859239a60e325abb86015950ecb5460b33b (1963 bytes, truncated false)
    boundary (producer runner, excludes .continuity/):
      before: HEAD f014ec32d8e1bc775d5ccfd992906391f729c3d8, changed []
      after:  HEAD f014ec32d8e1bc775d5ccfd992906391f729c3d8, changed []
      unchanged: true

  the declared suite ran in: delegated-workspace
    the bound command exited 0
  the test Check judged 14 declared assertions:  ✓ 14 of 14

  summary: Case case-c9a5fc710a53 is complete: every declared Check passed with Proof.

  source after: HEAD unchanged, working tree exactly as it was
  git status in the copy: .continuity/ledger/events.jsonl
  the committed ledger: still the byte-exact prefix, 37 events appended from event 46
  the observed diff was handed over: 52 lines, 1963 bytes
```

**What it proves, said exactly.** A coding agent nobody at Continuity chose
did work nobody at Continuity specified line by line, against a Brief a human
accepted and a digest pinned; Continuity observed what changed rather than
asking; the consumer's own declared suite ran **in the clone** and its own
declared Check judged all fourteen assertions on their own names; the boundary
observation held; and the clone was destroyed. **Invariant 6 in its strongest
form to date.**

**What it does not prove.** One agent, one Brief, one consumer, one run. The
worker's exit code was 0, so the "a non-zero exit changes nothing" branch was
exercised hermetically and **not** on the real path. The boundary observation
held, so the failing branch is likewise hermetic only. And the record names the
**copy's** HEAD, `dirty: true`, because the acceptance state the Run wrote in
that copy differs from the copy's own commit — the same honesty note ADR-0024
D-D made, appearing again exactly where it should.

**Two costs the real path exposed.**

1. **The worker finished 508 ms inside its reviewed timeout** — 119 492 ms of
   120 000. It passed, and it very nearly did not. The worker binding carries
   the scanner's defaults, which were reviewed for running a test suite; a real
   coding agent is a different shape of thing, and D-A anticipated exactly this
   ("a worker binding uses its own reviewed values inside those existing
   ceilings" — `command-spec` permits up to an hour) without a surface to say
   it. Increment 18's first mechanical item.
2. **The `.continuity/` exclusion earned its keep on the real path.** The
   Run wrote its own profile and ledger into the copy while the worker ran; a
   boundary observation that compared the whole tree would have failed the Run
   on Continuity's own writing. The exclusion is named in the record itself
   (`excludes: ".continuity/"`), so no reader has to infer it.

**Nothing was applied.** The diff left as a patch file the operator named,
outside the repository, and nothing else. Neither this session nor the product
applied it, and the product has no way to: no branch, no push, no pull request.
**The run's ledger suffix evaporated with the copy** — Fabio did not ask for it
to be committed, and a non-committing run remains the standing proof that the
default did not move.

**Nestfolio ends this increment at exactly seven unpushed commits, tree clean**,
five paths different from `e97f9733`: `package.json`, the Brief, the Procedure,
the profile, and the ledger.

### D-K. Handing the diff to the owner

_To be completed at checkpoint 4._

### D-L. `mutating` stays false, and the surfaces stop being coy about it

_To be completed at checkpoint 7._

### D-M. Self-hosting: eleven facts, and why no twelfth

_To be completed at checkpoint 7._

### D-N. The two Review Drafts, each given a jurisdiction

_Landed at checkpoint 1; recorded in full at checkpoint 7._

## The enumerated expectation diffs

_To be completed at checkpoint 5._

## Mechanical deviations from the implementation handoff

_To be completed at checkpoint 7._

## Consequences

_To be completed at checkpoint 7._

## What this increment does not demonstrate

_To be completed at checkpoint 7._

## The increment-18 candidates

_To be completed at checkpoint 7._
