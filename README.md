# Continuity

Continuity is a local-first foundation that makes AI-assisted work on a codebase dependable over
time. It observes a project and its toolchain, turns signals into reviewable Cases, lets humans and
coding agents execute those Cases durably, verifies outcomes with proof, and proposes human-reviewed
maturation of the project's own guardrails — with no autonomous learning and no model memory.

> **Runtime increment 1 — Observe mode.** The first executable slice is implemented: onboarding, one
> complete path from an accepted Signal to a verified Case, and the isolated consumer ladder against
> the Tiny Orders fixture. Its headline deliverable is a safety property, not a feature set —
> **Continuity writes nothing outside `.continuity/`** — asserted by `git status` inside an isolated
> consumer copy. There is still no `agent` step, no model invocation, no feedback loop, no Run
> resume, no rescan, no HTTP/SSE/MCP surface, and no SQLite read model. Studio is a Stage 0 fixture
> prototype at this point and is not wired to the runtime; it was rebuilt over the runtime in
> increment 23. See
> [ADR-0009](docs/decisions/0009-first-runtime-increment-and-observe-boundary.md).
>
> **Runtime increment 2 — self-hosting Observe.** This repository is now its own first consumer:
> `.continuity/profile.json` and `.continuity/ledger/events.jsonl` are committed here and end in a
> verified Case about this repository's own records. `pnpm demo` tells the whole story in plain
> sentences. Self-hosting is the Observe stage only and runs the built public bundle in place rather
> than an npm-installed package, so it claims no ADR-0006 rung-2 promotion evidence. See
> [ADR-0010](docs/decisions/0010-self-hosting-observe-and-the-demo.md).
>
> **Runtime increment 3 — the first `agent` step.** A third typed executor is open: a step whose
> answer comes from outside the product. It may only _select_ from the evidence it was given, and
> `official.citations-are-grounded@1.0.0` fails the Case when a returned string is not in that
> evidence. **No model is invoked.** Answers are replayed from a committed, hand-written
> `.continuity/recorded-answers.json` through the catalogue entry `recorded.no-model-invoked`, so
> nothing is spent and no network call is made. There is still no provider adapter, no cost of any
> kind, no Context Pack, no escalation or retry, and no per-run override of model or effort. See
> [ADR-0011](docs/decisions/0011-the-first-agent-step.md).
>
> **Runtime increment 4 — who answers, and through which door.** Each Model Catalog entry now
> declares how it is answered, and routing follows that declaration alone — never the entry id,
> never a fallback. The default is an external coding agent answering through
> `continuity agent brief` and `continuity agent submit`: Case-bound submissions, provenance
> recorded as a labeled claim ("reported, not verified"), billed to the agent's own subscription.
> The opt-in path is one bounded live call to the Anthropic Messages API from a single allowlisted
> adapter file, with the credential structurally confined to composition roots; per-step model and
> effort are enforced only there, because enforcement requires being the caller. The verification
> chain is hermetic by reviewed configuration plus guards; the only spender is the opt-in
> `pnpm test:live`, which verified a Case end to end against the real API — Claude Haiku 4.5 at
> low effort, 271 tokens in, 27 out, $0.000406 — after first proving the fail-closed paths for
> real (an unfunded account and a model-echo discard both failed the Run closed with nothing
> leaked and no fallback). This repository's own ledger also carries its first externally answered
> Case, answered by the implementation session itself through the public surface. See
> [ADR-0012](docs/decisions/0012-the-agent-surface-and-the-live-path.md).
>
> **Runtime increment 26 — durable Run resumption.** A Run whose process dies can now be
> **continued**, and the whole of the design is what a continuation may not carry. It is a
> **new** Run that names the one it continues — its own id, its own attempt number, its own
> record — bound to the same Case, the same Procedure version and the same Check digests, and
> authorised by the Case's **latest** Decision read fresh. It carries exactly one kind of thing:
> a **recorded answer**, because that is the only thing this product writes down whole. Every
> command is re-run and every Check is re-evaluated, so **no verification is ever carried across**
> — which means a continuation can end worse than a fresh attempt and can never end better than
> the Checks say. A Run whose Procedure delegates or publishes is continued too: the delegation
> step is **restored** from the durable candidate artifact its record names — a single-commit git
> bundle written beside the ledger, verified by digest — and the publish step is **reconciled**
> under the origin Run's own identity, observing what the provider already holds before it acts,
> so one human grant is still one branch across an interruption. What refuses, by name: a
> delegation step whose record names no candidate. No surface offers a resume control — a Run is
> work rather than a Decision — and where a Run cannot be continued the surface prints the
> fresh-attempt line and says why. See
> [ADR-0034](docs/decisions/0034-durable-run-resumption.md) and
> [ADR-0048](docs/decisions/0048-delegated-and-publishing-continuation.md).

## The product in one minute

A test failure, repository drift, a human observation, or another source produces a **Signal**.
Continuity can correlate and deduplicate Signals, then propose a **Case**: the intended outcome,
scope, completion conditions, priority, relationships, Runs, Checks, Decisions, and feedback in one
reviewable object. A human approves mutating work by default. A durable **Run** follows a versioned
**Procedure**, and **Checks** attach proof before the Case can complete. Failed proof can create a
bounded feedback Signal, but never grants mutation authority by itself.

The repository name and future command are `continuity`; the product name is Continuity.

- [One-minute visual overview](docs/diagrams/overview.svg)
- [Product vision](docs/product/vision.md)
- [Concept model](docs/product/concept-model.md)
- [Target architecture](docs/architecture/target-architecture.md)
- [Review guide](docs/product/review-guide.md)

## See it work

```sh
pnpm install --frozen-lockfile
pnpm demo
```

`pnpm demo` packs the real artefact, installs it into twenty-three throwaway projects — thirteen
copies of Tiny Orders, three shaped like Nestfolio's real declaration, and seven synthetic twins
built on the spot as git repositories — and narrates what happens: a Signal arrives, a human writes and accepts a
Case, one authorized Run executes the project's own declared test command, and a Check decides the
outcome.

- **A** — the test passes and the Case is **verified**.
- **B** — the test is skipped, so the command still exits 0 while the Check fails and the Case is
  **blocked**.
- **C** — a step outside the product names which assertions stand behind the outcome; every name is
  in the report, so the Case is **verified**.
- **D** — the same step names a test that does not exist. The name is plausible and wrong, the
  grounding Check catches it, and the Case is **blocked**.
- **E** — the answer arrives through the public agent surface: the demo script plays an external
  coding agent, submits with provenance, and the Case is **verified**.
- **F** — the project writes a **Procedure of its own**, commits it, and a person accepts it. The
  Run before acceptance is refused; after acceptance the Case is **verified**; and editing the
  accepted file makes the next Run refuse, naming the drift.
- **G** — the definition of done is a **committed file naming several things** that must each be
  true. One is not, and Continuity **blocks** the Case naming exactly which part and why — each part
  judged on its own declared test, not on the first. The project fixes it, and the same definition
  of done is **verified**.
- **H** — a project **shaped like Nestfolio's real declaration** (many scripts, several
  `test`-prefixed) is onboarded for the first time: Continuity proposes exactly one bound test
  command, a person selects the hermetic check with `--test-script` and accepts, and the project's
  first definition of done is **verified**, each condition judged on its own test.
- **I** — the same project **grows, by its own hand**: its node pin moves and it declares a lint
  gate. `continuity init` on the onboarded project is now the **rescan**: it shows the change as a
  reviewable diff and writes nothing. A person binds the gate with `--bind-command` and accepts —
  a **new profile version with its own Decision, superseding the first, never a rewrite**. The
  grown definition of done runs two bound commands under **two different Checks** and is
  **verified**; with the gate broken to exit 1, the same definition of done is **blocked**, naming
  that condition.
- **J** — the dress rehearsal for onboarding a real repository: a synthetic twin project is built on
  the spot as a git repository, its copy is made from **git-tracked bytes at HEAD** (an ignored
  `.env` structurally cannot reach it), Continuity installs into a **sidecar** (the project keeps
  its own lockfile and dependencies), and its spec-emitting `node --test` suite — no TAP anywhere —
  is judged by the **exit-code Check**: **verified**, then broken by the project's own hand and
  **blocked** by that condition's name, with every foreign `.continuity/` file byte-identical after
  — the twin's own `.continuity/.gitignore` included, found and left untouched.
- **K** — **the wall and the move**: the same twin, but the definition of done asks for one
  condition per named test, judged by the test Check. Bound to the spec-emitting script that is a
  wall — the suite exits 0 and the Case is **blocked**, every condition `report-unparseable`,
  because the declared evidence cannot be read. The move is the consumer's own **one-line
  `--test-reporter=tap` variant script**: the rescan shows no diff until a person rebinds through a
  **superseding acceptance**, and the same definition of done is then **verified per assertion** —
  then **blocked** naming the one condition the project breaks.
- **L** — **the tree that remembers**: the same twin, whose tree now carries **both halves of its
  standing state** — the declaration and the acceptance: the reviewed profile, the ledger of
  acceptance events, and the product's own courtesy ignore file, captured from a disposable copy
  and committed by the owner's hand. A later run reads them from tracked bytes at HEAD, accepts
  nothing but the Case, and is **verified per assertion**; its entire visible footprint is **one
  appended file** — the ledger continuing its committed prefix. A committed ledger line is then
  corrupted by hand: the next command **refuses loudly**, naming the line and the version-control
  remedy, repairing nothing — a `git restore` recovers exactly the committed history, and the next
  command continues the sequence.
- **M** — **the record moves forward**: the owner's choice to commit run history, made. The first
  run's post-run ledger leaves its disposable copy with the operator; the **commit seam** is
  checked — the captured bytes begin byte-exactly with what the tree already carries, the
  sequence continuing — and the owner commits them: one file, one commit, by a human hand. The
  second run starts from a tree that remembers more: the repeated ask is **deduplicated** against
  the committed history without gaining authority, a **fresh Case** opens from the same committed
  definition of done and is **verified per assertion**, and the append-only proof simply **moves
  its prefix** forward. A restore now recovers the first run's record too — **what is lost is
  only what was never committed** — and the second run's history still evaporates with its copy,
  deliberately. The demo closes with the packed binary pointed at this repository itself, whose
  rescan proposes **no change** — the stability half of the same promise, free.

No model is called anywhere: the answers of C and D were written by hand and replayed, and those of
E and F were submitted by the demo script playing the external coding agent, labeled as exactly
that. Every ending closes with `git status`, showing that nothing outside `.continuity/` was
written. The demo exits non-zero if any ending differs from the story it tells.

Scenario H is the first real-world step, and it has an honest ceiling stated wherever it appears.
**Onboarding a project's declaration is not running its suite.** Continuity reads what a project's
`package.json` declares, **discovers and proposes** one bound test command and the facts it can see,
and a **human accepts** — nothing is invented. A rung-1 Case then verifies only the facts Continuity
can decide from that bound command; it does not decide that the project's real suite passes, that the
code is good, or that the work is done — those remain a person's word — and **the coding agent still
writes the assertions that judge the coding agent** (ADR-0014, D7). The ceiling moved again in
increments 12 through 14, and its new honest form is: **the real consumer's tree carries its
standing state — the declaration and the acceptance — and its first run's history, committed by
its owner's choice**. Nestfolio's tree carries, by its owner's authorization, the per-assertion
Procedure, the 14-condition definition of done, the accepted Project Profile binding its own TAP
variant, the ledger of acceptance events, and — since the fifth recorded run — that run's 36
events, captured from the disposable copy and committed by the owner's own hand (ADR-0020,
ADR-0021, ADR-0022; the TAP variant itself was the owner's signposted one-line move, ADR-0019).
A committed ledger records **what was verified then, at those digests** — it is history, never a
badge on the tree's current state. The sixth recorded run read the grown, 40-event committed
prefix back from tracked bytes at HEAD: the repeated Signal was deduplicated against the
committed run-5 signal without gaining authority, a fresh per-run Case verified all fourteen
assertions, and its own history evaporated with its copy, deliberately — the owner's choice is
per-run, and nothing auto-commits. Per-run human acts remain starting the runner and the
Case-acceptance Decision; runs remain opt-in and human-started
(`pnpm test:real-consumer`, gated behind `CONTINUITY_REAL_CONSUMER=1` and an explicit
`CONTINUITY_REAL_CONSUMER_ROOT`, never part of the verification chain), against a disposable
copy built from the repository's git-tracked bytes at HEAD; when the source's HEAD does not
carry the committed declaration or the committed acceptance, the runner refuses loudly rather
than writing or re-accepting anything on the consumer's behalf. When the operator additionally
names a fresh file outside the source repository in `CONTINUITY_REAL_CONSUMER_LEDGER_CAPTURE`,
the runner's last act — machinery clean, before disposal — hands the post-run ledger's bytes to
that file, for the owner to commit or to let expire; unset, the record evaporates with the copy,
and that evaporation is the default (ADR-0022). Nestfolio's real `nx run-many -t test` fan-out
and its dependency install remain out, here and in the runner. The runner's exit status is a
documented three-value contract (ADR-0020): 0 — the machinery held and the Case is verified;
1 — a refusal or a machinery deviation; 2 — the machinery held and the Run recorded an honest
verdict that is not verified, which is the record, never a failure of the runner.

Scenario K states the boundary that made that move necessary, and it is a product decision, not a
gap: **Continuity reads exactly one machine-readable test-report format — TAP** (ADR-0019). Node's
spec reporter is a human-facing format with no stability contract, and the product's most
load-bearing verdict must not flip because a glyph changed in a Node minor; no spec-reporter Check
and no format auto-detection will be built. In a world whose default non-interactive reporter is
spec, the move belongs to the consumer: a one-line `--test-reporter=tap` variant script in its own
`package.json`, then a rebind through a superseding acceptance. Where a declaration emits only
spec, the exit-code Check remains the honest judge (scenario J), and the test Check's refusal
names the cause and the one-line fix rather than leaving a wall.

Scenario I carries the same honesty into the rescan and the new Check. The rescan reads what the
deterministic scanner reads — the declaration and the reviewed selections — so **a new script nobody
binds produces no diff**; Continuity observes what it reads and what a human binds, not every
declared script. A second bound command enters **only by human selection** (`--bind-command`, and
only a script `package.json` already declares); the scanner still proposes exactly one bound command
on its own. And `official.declared-command-succeeds` reads **an exit code and nothing else**: it is
strictly weaker than `official.declared-test-passes` on a test command — a suite whose every test is
skipped still exits zero — and must never be presented as covering what the test Check covers. It
earns its keep on the second, non-test command. The growth in scenario I is a hermetic stub on a
fixture project; a real second command a real Case names remains a later increment's concern, and
the real level-1 suite is the opt-in runner's territory, not this chain's.

## Run the CLI against the fixture

`examples/tiny-orders` is a zero-dependency consumer fixture. Copy it somewhere outside this
repository, then drive the whole path through the built CLI:

```sh
pnpm install --frozen-lockfile
pnpm build

cp -R examples/tiny-orders /tmp/tiny-orders && cd /tmp/tiny-orders
git init && git add -A && git commit -m "fixture"

CONTINUITY="node $OLDPWD/apps/continuity/dist/continuity.js"

$CONTINUITY init                       # proposes a Project Profile and writes nothing
$CONTINUITY init --accept --reason reviewed-and-accepted

$CONTINUITY signal submit - <<'JSON'
{ "specversion": "1.0", "id": "SIG-1045", "source": "/tiny-orders/tests",
  "type": "test.regressed", "time": "2026-07-22T08:59:00.000Z", "subject": "orders outbox",
  "datacontenttype": "application/json", "correlationid": "c-1", "causationid": "c-1",
  "traceparent": "00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01",
  "data": { "summary": "The outbox dispatch behaviour needs a verified Case.",
            "fingerprint": "tiny-orders:test.regressed:outbox",
            "mutation_authority": false, "evidence_refs": [] } }
JSON

$CONTINUITY case open --from-signal <signal-id> \
  --title "Verify the outbox dispatches once" \
  --outcome "The declared outbox assertion passes with Proof." \
  --condition 'The declared test "orders outbox dispatches once" passes.' \
  --check official.declared-test-passes@1.0.0 \
  --param 'test_name=orders outbox dispatches once'

$CONTINUITY case accept <case-id> --reason outcome-agreed
$CONTINUITY run start --case <case-id> --procedure official.verify-declared-test@1.0.0
$CONTINUITY inspect run <run-id>

git status --porcelain      # only .continuity/ paths
```

A definition of done with several completion conditions is a committed file rather than a wall of
flags. Write a reviewed proposal (`case-proposal.schema.json`) and open the Case from it:

```sh
cat > .continuity/cases/outbox.case.json <<'JSON'
{ "title": "The outbox behaviour is fully verified",
  "intended_outcome": "Two declared outbox assertions each pass with Proof.",
  "completion_conditions": [
    { "condition_id": "dispatches", "statement": "The outbox dispatches once.",
      "checks": [ { "check_id": "official.declared-test-passes", "version": "1.0.0",
                    "params": { "test_name": "orders outbox dispatches once" } } ] },
    { "condition_id": "rejects", "statement": "The outbox rejects an unknown message.",
      "checks": [ { "check_id": "official.declared-test-passes", "version": "1.0.0",
                    "params": { "test_name": "orders outbox rejects an unknown message" } } ] } ] }
JSON

$CONTINUITY case open --from-signal <signal-id> --from .continuity/cases/outbox.case.json
```

Continuity evaluates each completion condition on its own parameters. If one is false — a skipped
or missing test — the Case blocks naming that condition, while the others pass. The flag form above
stays for a single condition; mixing it with `--from` is refused.

To drive the Procedure that contains an `agent` step, write the answer first — Continuity never
writes this file, and without it the Run fails rather than guessing:

```sh
mkdir -p .continuity && cat > .continuity/recorded-answers.json <<'JSON'
{ "schema_version": "0.1.0",
  "answers": {
    "Name the assertions in the declared test report that bear on this Case's intended outcome.": {
      "cited_assertions": ["orders outbox dispatches once"] } } }
JSON

$CONTINUITY case open --from-signal <signal-id> \
  --title "Name the declared tests that stand behind the outbox outcome" \
  --outcome "The assertions that stand behind the outbox behaviour are named from the report." \
  --condition "Every assertion the agent step cited appears verbatim in the declared test report." \
  --check official.citations-are-grounded@1.0.0

$CONTINUITY case accept <case-id> --reason outcome-agreed
$CONTINUITY run start --case <case-id> --procedure official.name-verifying-tests@1.0.0
```

Change one cited assertion to a name the report does not publish and the Check fails with
`citation-ungrounded`, and the Case does not complete.

### Publishing a Procedure of your own

Only Continuity ships `official.*` Procedures. A project publishes its own by committing a
definition under `.continuity/procedures/`, named after the definition it contains, with an id in
the `project.` namespace:

```sh
mkdir -p .continuity/procedures
cat > .continuity/procedures/project.name-verifying-tests.1.0.0.procedure.json <<'JSON'
{ "schema_version": "0.3.0",
  "procedure_id": "project.name-verifying-tests", "version": "1.0.0",
  "title": "Name the declared tests that stand behind the intended outcome",
  "provenance": "project", "mutating": false,
  "steps": [
    { "step_id": "run-declared-test", "title": "Run the declared test command",
      "executor": "command", "command_ref": "test" },
    { "step_id": "name-verifying-tests", "title": "Name the assertions that bear on the outcome",
      "executor": "agent",
      "objective": "Name the assertions in the declared test report that bear on this Case's intended outcome.",
      "model": { "catalog_id": "external.agent-supplied", "effort": "low" },
      "justification": "Quoting names out of a bounded report needs the cheapest model.",
      "answer_ref": "cited-assertions", "evidence_ref": "preceding-command-stdout" },
    { "step_id": "evaluate-citations", "title": "Evaluate the grounding Check",
      "executor": "check", "check_id": "official.citations-are-grounded",
      "check_version": "1.0.0" } ] }
JSON

$CONTINUITY procedure accept \
  .continuity/procedures/project.name-verifying-tests.1.0.0.procedure.json \
  --reason reviewed-and-accepted
```

The file has no authority until that command records the Decision — a file arriving is like a
Signal arriving. Acceptance validates the definition, resolves every model it names against the
shipped catalogue, and pins the digest of the exact bytes you read. Afterwards the definition loads
only while the file still matches: edit it and the next Run refuses, naming the drift, because a
changed definition is a new version and never a rewrite. Continuity never writes a definition file.

A project Procedure may run reviewed profile commands, ask an agent step of any catalogue entry —
including a live one, which is how a project chooses the live path — and reference product-shipped
Checks. It may not declare `"mutating": true`: no mutation-approval gate exists in this version, so
a mutating Procedure is refused rather than silently treated as safe.

`pnpm test:consumer` performs exactly this, in a throwaway directory against the packed artefact —
the scenarios above plus the whole project-Procedure rung, including a live-bound definition whose
Run without a credential must fail closed — and asserts on each. Set `CONTINUITY_KEEP_FIXTURE=1` to
keep the temporary consumer for inspection. `pnpm demo` drives the same machinery and narrates it
instead of asserting on it.

## Connect your tracker

`continuity poll <owner>/<repo>` reads the open issues of one GitHub repository, records each one
as a Signal, and proposes. It opens nothing, accepts nothing, and authorises nothing — polling an
issue is Continuity noticing that somebody asked for something, and nothing more.

```bash
continuity poll octo/tiny-orders
```

**The token, in one line.** Set `GITHUB_TOKEN`, or set `CONTINUITY_GITHUB_TOKEN` if you want to be
explicit — the product-namespaced name is checked first, so a deliberate handover always wins over
whatever your shell happens to carry.

**The minimum privilege.** A fine-grained token with **Issues: read** on the repository you are
polling. That is all this command can use, and a broader token buys you nothing here. The GitHub
CLI's own token works too (`GITHUB_TOKEN=$(gh auth token) continuity poll octo/tiny-orders`) and is
considerably broader than needed.

**Where to keep it is your choice.** The GitHub CLI, an OS keychain, a shell or `direnv`
environment file, a secrets manager — whatever you already use. **Continuity stores none of it**:
it reads the variable at the moment it makes the request, puts it in one header, and it appears in
no record, no log, and no message. It will also refuse to hand that variable to any command it runs
for you, so a token cannot reach a test or a worker through Continuity's own configuration.

One caution, if you also use delegated runs: a token in a plaintext file **inside your repository**
(a `.env` and its kind) is readable by a delegated worker, which runs as you and can walk back to
your source tree through the clone's `origin`. Keeping the value in your environment rather than in
a tracked-adjacent file closes that particular path.

One token per GitHub account is normal. Per-repository tokens are available and start earning their
keep when a credential can _write_ — which is the next section.

**The limit that matters most, said plainly: Continuity records the ask and never writes the
definition of done.** An issue is somebody describing a problem. Turning that into "this is
finished when this test passes" is a judgment, and inventing it from prose is the one thing this
product exists to refuse. So a poll prints the exact `continuity case open --from-signal <id>
--from <path>` line and stops there; you write the completion conditions, and you accept them.

Polling the same repository again records nothing new: an ask is identified by the tracker's own
immutable id, so an edited title — or even a renamed repository — is still the same ask. Continuity
will say the wording changed; it will not pretend a second thing was asked for. It reads one bounded
page and tells you when more exist, and it does not read closed issues, comments, labels, or pull
requests: a pull request is somebody answering, not somebody asking.

## Publish a candidate

After the Checks a person declared have passed, Continuity can push the branch and open the pull
request itself. **The runner does it, never the agent**, and only because a person wrote the
permission down before the run.

```bash
# The permission, in the approval that already authorises the work
continuity case accept <case-id> --reason outcome-agreed --may-publish
```

That prints, and records, one sentence:

> A Run of this Case may publish a candidate branch to github.com/&lt;owner&gt;/&lt;repo&gt; and open a
> pull request there; it may not merge.

**What the grant is.** A second entry in the Decision's `scope` array —
`publish:github:<owner>/<repo>` — resolved from your own `origin` remote rather than typed. There
is no default, no inference, and no way for it to appear except you typing the flag. The runner
reads the array; the sentence is for you.

**One act, one candidate.** The grant authorises **exactly one published branch**. Once a run has
published one — and the provider has confirmed it holds it; an attempt that changed nothing there
consumes nothing — a further publish needs you to accept the Case again with the flag. That is
what makes the effect safe to reach from a scheduled line: however often a timer fires, Continuity
publishes once per act of yours. You can also withdraw the permission before then by accepting the
Case again without the flag, which is recorded as a fact rather than an edit.

**Two independent acts are required, and neither is enough on its own.** You accepted a Procedure
that declares a `publish` step, and you granted this Case's Decision the permission. A Run with one
and not the other refuses **before the agent starts work**.

**Two credentials, and which is which.**

| What                | Variable                          | Needs                                           |
| ------------------- | --------------------------------- | ----------------------------------------------- |
| Pushing the branch  | none — Continuity holds nothing   | your own git configuration, as you already push |
| Opening the request | `CONTINUITY_GITHUB_PUBLISH_TOKEN` | **Pull requests: read and write**, that repo    |

The push uses **your** git setup — an SSH key, a keychain helper, whatever your OS holds.
Continuity hands git no credential at all, and it strips its own from every git child's
environment, so the push cannot authenticate with the pull request's token. It sets
`GIT_TERMINAL_PROMPT=0` so a missing credential fails immediately instead of hanging on a prompt
nobody is there to answer.

The pull request reads `CONTINUITY_GITHUB_PUBLISH_TOKEN` and nothing else. `GITHUB_TOKEN` is
deliberately **not** accepted here: inside a CI runner that name is an ambient token that can
write, and accepting it would let an unattended process publish. `CONTINUITY_GITHUB_TOKEN` is not
accepted either — the token that reads your tracker should not be one that can write. A
fine-grained token scoped to the one repository, with **Pull requests: read and write**, is the
whole of what it needs; it never needs write access to contents.

**Where the branch goes.** One reserved namespace, `refs/heads/continuity/candidate/<run-id>`,
computed from the run and unique by construction — so your default branch, a protected branch and
any existing branch are unreachable rather than defended against. Never forced, never `--all`,
never `--tags`, and never to anything but your repository's own remote. The base is the branch your
HEAD is on, and it is not configurable: opening a candidate against anything else would silently
retarget the change.

**What is published is what was verified.** The commit is made in Continuity's own throwaway clone
at the moment it observes what the agent changed — before your test suite runs there — so the tree
on the branch is exactly the tree the Checks were executed against, and the record binds the two by
digest. A run whose Checks did not pass publishes nothing at all.

**And the part that matters most: Continuity cannot merge.** It cannot close, comment, label,
review, or delete either. Those are not switched off — there is no code in the product that could
do them, and a boundary guard refuses one being written. Whether a candidate lands is yours to
decide, and it always will be. If the push succeeds and the pull request does not, Continuity says
so, hands you the compare link, and stops: it never retries, never rolls back, and never deletes a
branch it published.

## Run it on a timer

Continuity installs no timer, arms no unattended schedule, and has nothing in it that decides what
to work on. The one resident form it ships is `continuity poll --every <seconds>` (ADR-0057 D-A):
the same poll, fired in the foreground once per interval — at least five seconds — each firing
printing its own outcome under the same exit codes, until you stop it with Ctrl-C. It is a
schedule you watch: nothing detaches, nothing survives the process, a firing that fails is printed
and the next fires anyway. For everything else — `continuity run start` above all — **the timer is
yours.** You write one line in your own `cron` or `launchd`, and Continuity does not install it,
does not read it, and does not know it exists — exactly as `cron` running your test suite is not a
permission `npm` holds.

```cron
# crontab -e — every half hour, read the tracker and write down what it says
*/30 * * * *  cd /path/to/your/project && /path/to/node_modules/.bin/continuity poll owner/repo
```

```xml
<!-- ~/Library/LaunchAgents/local.continuity.poll.plist — the same thing on macOS -->
<key>ProgramArguments</key>
<array>
  <string>/path/to/node_modules/.bin/continuity</string>
  <string>poll</string>
  <string>owner/repo</string>
</array>
<key>WorkingDirectory</key><string>/path/to/your/project</string>
<key>StartInterval</key><integer>1800</integer>
```

**Continuity ships neither file.** There is no `continuity schedule`, no `--interval`, and nothing
the product writes outside `.continuity/`. Copy what fits, or write your own.

**What is safe to put on a line.** `continuity poll` is: it reads asks and proposes, and proposing
is not deciding. `continuity run start` is too — but it needs a Case and a Procedure, and **nothing
in this product chooses them**. Something that chose would be policy-based auto-run, which the
product defers on purpose. You name them, or nothing runs.

**The run half of the line, written out.** It is the same shape, with the two things you name in it:

```cron
# every half hour, do the work somebody already agreed to
*/30 * * * *  cd /path/to/your/project && /path/to/node_modules/.bin/continuity \
    run start --case case-xxxxxxxxxxxx --procedure your.recipe@1.0.0 --actor schedule:launchd
```

Somebody accepted that Case, and granted the publish permission if the recipe publishes, **before**
this line ever fired. A schedule starts work that was already authorised; it authorises nothing
itself. When the Case is finished, this line keeps firing and **exits 2 every time, recording
nothing** — forever, for free. Deleting it is yours to do. Continuity will not remind you, because
noticing would mean reading your scheduler, and it does not do that.

**Credentials, under a scheduler.** A scheduler has no shell, so nothing your `.zshrc` exports
exists when the line fires. Continuity reads `CONTINUITY_GITHUB_TOKEN` (the poll) and
`CONTINUITY_GITHUB_PUBLISH_TOKEN` (the pull request) **from the environment at the moment of use**,
so you have to put them there yourself — most simply in a small wrapper script your line calls,
which reads them from wherever you keep secrets and exports them for that one invocation. Two
things matter: **do not put a token in the plist or the crontab**, where it is world-readable and
lands in backups; and the **push carries no Continuity credential at all**, so `git` has to be able
to authenticate the way it does when you are not logged into a terminal.

**What each command does when it finds nothing** — worth knowing before you pick an interval:

| The line fires and…                      | It does this                                                                  |
| ---------------------------------------- | ----------------------------------------------------------------------------- |
| the tracker has nothing new              | exit `0`, "recorded 0" — **and it writes one event per open ask** (see below) |
| a run is already going                   | exit `3`, naming the run. Other commands are not blocked by it                |
| the Case is finished                     | exit `2`, nothing recorded                                                    |
| the publish permission was already spent | exit `2`, before any work is started or paid for, nothing recorded            |

**A firing that finds nothing still writes, and it is worth saying plainly.** A poll notes that it
saw an ask again — one line in the record per open ask, every time, whether or not anything changed.
That is deliberate: it is what lets you check later why nothing was added, and a record that went
quiet because the news was boring would be a record choosing what to tell you. But the file has no
size limit, so **choosing an interval is choosing a growth rate**. Every half hour against five open
issues is roughly two hundred and forty lines a day.

**`--actor` is where you say what started it.** `--actor schedule:launchd` is written into the
record verbatim. It is a **display claim, not an identity**: Continuity does not authenticate it,
anything that can run the command can type any name, and every screen that shows one says so. There
is no field anywhere saying a run was unattended or that nobody was present — Continuity cannot see
whether you are in the room, and it will not guess.

**Exit codes, for a script that is reading them:**

| Code | Meaning                                                                                              |
| ---- | ---------------------------------------------------------------------------------------------------- |
| `0`  | it verified                                                                                          |
| `1`  | it did not verify — a Check failed, or the Case is blocked                                           |
| `2`  | it refused before acting; nothing changed                                                            |
| `3`  | another Continuity command or another Run holds the project — **not now**, not a failure of the work |

`3` is the one worth handling: retry later, and do not treat it as an error.

**What overlaps safely.** A long run no longer holds the project. A poll fired while a run is
executing records its asks and exits `0`; a run whose process is killed is recorded as interrupted
by the next command that runs. What is still refused is a **second run** while one is executing —
one run at a time, and the refusal says which run and since when.

**The one guarantee about acting.** However often your line fires, a publish permission is spent by
one published branch. The number of runs a schedule starts is yours to bound; the number of pull
requests it can open per approval is one.

## Continuity watching Continuity

This repository is a consumer of itself, in Observe mode. `.continuity/profile.json` binds the
reviewed test command to the `test:tap` script — a bounded vitest slice in TAP form, selected by a
human with `continuity init --test-script test:tap` from the scripts `package.json` already declares
— and `.continuity/ledger/events.jsonl` records 44 Signals, 46 human-authored Cases, and 48
authorized Runs.

Those counts are **derived and checked**, not maintained by hand:
[`tools/self-host/doc-claims.test.ts`](tools/self-host/doc-claims.test.ts) replays the ledger and
fails this sentence when it stops being true. The record is not a story with a fixed number of
chapters, and it is no longer told as one — what each Case decided is in the ledger, and which
decision each increment recorded is in
[`docs/decisions/README.md`](docs/decisions/README.md).

What the record does hold, from the beginning: the first Case is over
[`tools/self-host/records.test.ts`](tools/self-host/records.test.ts); the second carries this
repository's first inference step, which named five assertions from its own test report and had
every one confirmed by the grounding Check; the fourth is the first Case answered by a real
external coding agent through `continuity agent submit`; the fifth runs on a **Procedure this
repository published itself**
([`project.name-verifying-tests@1.0.0`](.continuity/procedures/project.name-verifying-tests.1.0.0.procedure.json)),
accepted through `continuity procedure accept` and pinned to its digest. From the sixth onward each
increment carries its **own definition of done** — the rung-1 Case
[ADR-0014](docs/decisions/0014-the-increments-own-definition-of-done.md) built — run on the project
Procedure
[`project.increment-is-complete@1.0.0`](.continuity/procedures/project.increment-is-complete.1.0.0.procedure.json)
and verified. What those Cases decide is a set of named facts and nothing more; that the chain is
green, the code is good, and the summary is honest stays the session's word and Fabio's go.

The reviewed TAP slice publishes **eleven facts**, and each one is a condition the increment's own
Case names: the committed records validate; every committed Procedure still hashes to the digest its
acceptance recorded; every committed Case matches the Case the ledger opened from it; the increment
ADR is present at its expected status; the operating contract's phase and that ADR name the same
increment; the guards pass; nothing outside `.continuity/` is uncommitted; the branch has no upstream
and no tag at its head; **the committed Project Profile still hashes to its accepted digest**; **a
fresh deterministic scan proposes no change to it**; and every committed ledger revision is a
byte-prefix of its successor within its format epoch.

That last-but-one is the declaration-staleness tripwire: if a later increment changes what the
scanner reads without a reviewed rescan, the increment's own Case blocks by that condition's name.
This repository's profile was accepted once and has not needed to move, so its rescan is the honest
no-op; the change half of invariant 8 — rescan, diff, a superseding acceptance — is demonstrated on
the fresh consumer of scenario I, never by re-accepting this profile as ceremony.

`.continuity/recorded-answers.json` is committed. Its `answers` section **was written by hand**;
its `submissions` section was written by `continuity agent submit` on behalf of external coding
agents, whose reported model is a claim Continuity records, labels, and does not verify — trust in
those answers comes from the grounding Check. No model has ever been invoked from this
repository's own records: the ledger names each answer's channel, so that is visible without
reading any code. The ledger also carries every schema version the product has written — the
original twelve lines stay `0.1.0`, increments 3 and 4 declare `0.2.0`, and everything from
increment 5 declares `0.3.0` — because a schema whose instances are immutable must accept every
version it has ever written.

```sh
pnpm continuity list cases      # runs a fresh build of the public bundle, then that bundle
pnpm continuity inspect run <run-id>
pnpm continuity studio          # writes the page below, over this repository's own records
```

Two honest limits. Self-hosting runs the **built bundle in place**, not an npm-installed package:
the packed-and-installed path is proven by the isolated consumer harness, not by self-hosting. And
the self-hosted Case verifies one vitest slice — `pnpm verify` remains this repository's actual
quality gate and is not what the Case verifies.

## Read the record as a page

Continuity has a second surface. `continuity studio` writes one page showing this project's
Signals, Cases, Runs, Decisions and Check results, and prints where it went:

```sh
continuity studio                  # .continuity/diagnostics/studio.html
continuity studio --out ~/page.html
continuity studio --format json    # the same snapshot, printed, writing no file
```

Open it in a browser. Four things are worth knowing before you do.

**It is a file, not a server.** Nothing is listening on your machine because of it, and nothing is
serving it — the page opens over `file://`, and every byte of markup, style, script and data it needs
is already inside it. It is readable by exactly what can already read the ledger it was built from.

**It is a snapshot.** Anything recorded after it was generated is not on it. Running the command
again is the only refresh there is, and the page says so at the top.

**It decides nothing.** There is no button, no form, and no control of any kind: it cannot accept a
Case, start a Run, approve anything, or reach outside the file it is. Where the record shows
something waiting for you, it prints the CLI line you would type.

**The default location is already ignored.** `.continuity/diagnostics/` is in the ignore file
Continuity writes, so the page never appears in your `git status`.

## Record a judgment from that page

```sh
continuity studio --serve          # serves the same page, and its acts, until you stop it
```

This binds `127.0.0.1` on a port your operating system chooses, prints one link carrying a
one-time key, and runs in the **foreground** until you stop it with Ctrl-C. It writes no file at
all, and it prints a line for every act it records and every request it refuses. It is not combined
with `--out` or `--format json`: those are different acts, and asking for two at once is a usage
error that says so.

**The served page can record the Decision that accepts a Case, a Procedure, a Brief or a Profile
you have read, the opening of a Case from a committed proposal, a committed Signal envelope
under `.continuity/signals/` whose fingerprint the ledger has not captured, and the start of a
Run whose complete line the record proposes and whose plan performs no provider write** — each the
same act the corresponding CLI command performs, through the same application command. The floor
did not move: you still name the target and still name why. What changed is the input device. The
target is on the screen whole when you choose — a Case's conditions, a Procedure's steps, a
Brief's text, a Profile proposal's facts and diff, an envelope's summary, source, subject and
fingerprint; the choice within the act (the reason code, or the Signal a Case answers) is made
from the record's own offerings with none selected in advance; the control does not exist until
you have chosen; and it names the write it performs — **"Record this Decision"**, or, for the
three acts that record no Decision, **"Open this Case"** because opening is authorship, **"Record
this Signal"** because capture is not judgment, and **"Start this Run"** because starting a Run is
work under a Decision already recorded. A Run started here proceeds in the process serving the
page — the redirect lands when `run.started` is durable, the page never updates by itself, and
reloading it shows the record as it is. The record proposes, the page echoes, the server
re-derives: an artefact already accepted, a proposal already opened, an ask already recorded, a
Case that completed, or committed bytes that no longer match what the page showed are refusals
with the product's own sentence, and no request value is ever joined to a path.

An envelope is the same file `continuity signal submit <file>` reads, committed in your own tree,
so recording one from a browser constructs nothing: the page sends the act's identity, and the
server loads the bytes, re-validates them against the published schema, re-derives that the
fingerprint is still uncaptured, and submits through the one ingress the CLI uses.

**What it may never do:** grant a permission to publish, start or continue any Run whose plan
would publish, name the Procedure of a first Run, select a binding, or reach a provider. Where the
record shows one of those awaiting you, the page prints the line and says why it is a line rather
than a control.

**And what the machinery does not claim.** A port on your own machine is reachable by every other
page your browser has open, so before recording anything the server asks five separate questions,
any one of which failing is enough: did the request carry the session it handed out; did it come
from exactly this address and no other name for it; did the browser say it came from this page; did
it echo the value only this page has; and was the one-time key used exactly once. No response ever
carries a CORS header, and the page's own script and style are admitted by hash under a policy that
permits no origin at all. **None of that identifies a person.** It stops a web page you visited from
becoming a confused deputy; the operating-system user boundary is still the security model, and
anything already running as you can still read the record.

The honest limit, said plainly: **somebody who will not use a command line can record a committed
ask, accept every artefact, open and accept every Case, and start and continue the work — any Run
whose complete line the record proposes and whose plan performs no provider write. They still
cannot grant a publish, start or continue a publishing Run, or select a binding.** A page-started
Run may still run commands, invoke a model, or pay a worker, because a reviewed Procedure and a
recorded acceptance authorized exactly that work before the click — what it can never do is
publish. Every permission to reach outside this machine is begun at a terminal, and so is a first
Run, whose Procedure a person names.

To work on Studio itself, `pnpm dev` serves it with Vite — over this repository's own real records,
because no Studio input is hand-authored anywhere, development included.

The four editable diagrams are available together in the [diagram index](docs/diagrams/README.md):

1. [One-minute overview](docs/diagrams/overview.svg)
2. [Onboarding and binding](docs/diagrams/onboarding.svg)
3. [Universal runtime loop](docs/diagrams/runtime-loop.svg)
4. [Ownership and packaging](docs/diagrams/ownership.svg)

## Workspace

Each package exists because the current increment needs the working code in it:

```text
packages/contracts/   Canonical JSON Schemas, generated types, validators, semconv
packages/core/        Domain: ports, Case Engine, pure projection, application commands
packages/project/     Deterministic project mapper
packages/runtime/     Typed executors, TAP parser, recorded-answer adapter, product-owned
                      Procedures, Checks, and Model Catalog
packages/storage/     Ledger, lock, evidence, reviewed profile, diagnostic capture
apps/continuity/      Composition root: the CLI and the single publishable artefact
apps/studio/          Studio: the React surface `continuity studio` renders into one
                      self-contained page. It reads, and has exactly one control — a native
                      form that records the Decision accepting a Case. It imports no domain
                      package and calls nothing over the network — two guards say so
examples/tiny-orders/ Zero-dependency consumer fixture and three scenario overlays
examples/nestfolio-shaped-consumer/
                      Fixture mirroring Nestfolio's multi-script declaration; bound test is a
                      hermetic stub (the real suite runs only opt-in, in a disposable
                      tracked-bytes copy — verified per assertion in increment 11, never here)
tools/harness/        The ADR-0006 pack, install, and run machinery, shared by the runners
tools/consumer-test/  The isolated ladder's assertions
tools/demo/           The same ladder, narrated (`pnpm demo`)
tools/real-consumer/  The opt-in, env-gated runner against the real consumer repository; it
                      reads the consumer's committed declaration and committed acceptance,
                      accepts nothing but the per-run Case Decision, hands the post-run
                      ledger to an operator-named file outside the source only when asked
                      (ADR-0022), and exits by a documented three-value contract (ADR-0020)
tools/self-host/      The declared assertions over this repository's own committed records
tools/guards/         Boundary guards a type checker cannot express
```

Dependencies point inward — `contracts` ← `core` ← {`project`, `runtime`, `storage`} ← apps — and
Nx lint rules enforce it. `core` imports no `node:*` builtin. All `packages/*` are private; only
`apps/continuity` is published, as a single bundled file with the canonical schemas beside it. Nx
orchestrates repository development only; it will never be required in a consumer project.

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm build
pnpm test            # the eight verification lanes, in order
pnpm setup:browsers
```

`pnpm test` is the eight verification lanes — product correctness, contract
compatibility, deterministic faults, the packed consumer, Studio and browser,
self-host record integrity, process compliance, and the demo narration — run in
that order and stopping at the first that fails. Each lane is its own script
(`pnpm lane:3-faults`, `pnpm lane:6-self-host`, …) runnable alone, and
[`tools/lanes/lanes.mjs`](tools/lanes/lanes.mjs) is the one authority for which
test file runs in which lane and what a failure there means. `pnpm
contracts:check`, `pnpm test:e2e`, `pnpm test:consumer`, `pnpm test:runner-arc`,
`pnpm guards` and `pnpm demo` each run inside the lane that owns them; `pnpm
test:tap` is the self-host lane's own slice, the one the self-hosted Case
declares as this repository's test. `pnpm verify` chains the format check, lint,
typecheck, build and the lanes.

`setup:browsers` is required once on a fresh machine before the Playwright path; it installs the
pinned Playwright release's Chromium build into the local user cache.

## Human control and local data

Triggers may capture, correlate, and propose work automatically; they do not inherit mutation
authority. Mutating Runs require human confirmation by default — and there is exactly one mutating
run: one that publishes a candidate branch and opens a pull request, confirmed by a Decision
recorded **before** it, naming the effect in words, and good for **one** published branch. There is
no approval gate after the fact, and adding one is not planned: an approval that arrives after the
work is not a floor. Putting a Continuity command on a timer confers no authority either — a
schedule is your operating system's, and what a run may do is still exactly what a reviewed
Procedure declares and what a recorded Decision grants. Procedure or policy promotion always
retains a human floor. A Procedure a project publishes for itself takes effect only through
an explicit acceptance Decision, pinned to the digest of the bytes that were reviewed — a file
appearing in `.continuity/procedures/` grants nothing on its own. Product truth is recorded
independently of display verbosity.
Operational telemetry is local-only by default, optional remote export is disabled, and diagnostic
bundles must be previewed and sanitized before sharing.

The substantive, model-neutral repository instructions live in the
[agent operating contract](docs/engineering/agent-operating-contract.md). `AGENTS.md` and
`CLAUDE.md` are thin pointers only.
