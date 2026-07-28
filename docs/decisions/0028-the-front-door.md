# ADR-0028: The Front Door — GitHub Intake, Polling Only

- Status: **Accepted** (2026-07-28; the owner approved the increment-20 closing
  report, and the increment-21 session recorded the status at its first
  checkpoint)
- Date: 2026-07-28
- Scope: increment 20 — **§6 step 2**, in the minimal form the core spec
  describes. A `continuity poll <owner>/<repo>` command reads a tracker's open
  issues by immutable node id, records each as a Signal through the same Signal
  Gateway `continuity signal submit` uses, and deterministically proposes —
  propose-only, exactly as invariant 2 requires. With it come one tracker
  observation port, one named GitHub adapter, one optional additive
  `external_ref` on the Signal record (envelope **0.6.0**), the credential rules
  §4.6 promised, and the guard surface that makes them real.
- Supersedes nothing. Extends ADR-0027 (the widened runner and the second real
  run) and marks it **Accepted**.

## Why this increment exists

The core spec's one-line product position says trackers coordinate what teams
want to do. Until this increment that sentence was empty: Continuity could not
see a tracker. Every Signal in every ledger, across nineteen increments and two
consumers, was typed by a human at a keyboard.

Increment 17 built §6 step 1 (delegation). The owner fired every remaining
owner-fireable §7 trigger on 2026-07-28 and fixed the build order, and step 2 —
entry 7, the GitHub connector's polling half — is next.

This is the first increment in which the word **automatically** in invariant 2
is true of anything. That is exactly why the invariant's second half — _and they
never gain mutation authority_ — has to be structural here rather than promised.

## Decision

The design outcomes D-A through D-P, resolved by the increment-20 design session
and recorded here. Sections are filled in as each checkpoint lands.

### D-A. What increment 20 takes, and what it cuts

**Taken:** the tracker observation port and one named GitHub adapter (D-C), the
immutable external reference on the Signal record (D-D), the `continuity poll`
command with its deterministic propose-only correlation (D-B, D-E), the
credential rules and the guard surface that enforces them (D-G, D-H), the
fake-tracker hermetic proof — consumer scenario **n** and demo scenario **P**
(D-K) — and one authorized real poll against a real GitHub repository (D-L).

**Cut, each with its reason:**

- **A tracker connection in the accepted Profile.** The container is an
  **argument the human names** (D-B), not accepted configuration. Three reasons.
  It mirrors `case open --from <path>`: the argument names what the human means
  and is not a failed lookup (ADR-0027 D-A's own reasoning). A poll records
  Signals, which carry no authority, so no acceptance gate is being skipped. And
  a Profile field would put a discovered value into every consumer's proposal —
  which would turn this repository's own self-hosting fact 10 ("a fresh
  deterministic scan proposes no change to the accepted Project Profile") red,
  and would force a superseding acceptance in Nestfolio before its next real run.
  Filed with §6 step 4: a timer needs a stable container, and that is the
  increment that will want it.
- **A cursor, high-water mark, inbox, delivery receipt, or webhook.** Entry 8
  stands with its own observed trigger.
- **Pagination beyond one bounded page.** The poll reads one page and **says
  plainly** when more exist. Following pages is cursor machinery.
- **`role`, `connection_id`, `account_or_site_id`, `observed_revision`** from the
  catalog's `ExternalWorkItemRef` (R6 §11.2). Every reference this increment
  produces is an origin; a vocabulary with one value is decoration. There is one
  owner and one credential, read at the moment of use, so a connection is not a
  record here. Filed against R6 §11.2 for the day a second connection exists.
- **An external reference on a Case.** The reference lives on the **Signal**, and
  a Case reaches it through the Signal it cites. The catalog's many-to-many
  cardinality is machinery for a problem nobody has.
- **Closed issues, comments, labels, assignees, milestones, Projects.** Not read.
  A closed issue is not an ask.
- **Jira** (entry 9), and any second provider. `provider` is an enum with one
  value so a second one is an explicit later decision rather than an accident.

Nothing is removed from the deferral ledger, and nothing is added to it.

### D-B. The command: `continuity poll <owner>/<repo>`

One positional argument, in the provider's own name shape. **No flags beyond
the globals** — a second container, a filter, a mapping, a cursor and a page
each have nowhere to be typed. It:

1. requires an accepted Profile — the existing refusal, unchanged;
2. makes **one bounded read of the provider, before any write lock is taken**. A
   poll that cannot read records nothing, and no lock is ever held across a
   network call — which matters, because deferral entry 2's observed trigger is
   "a user blocked by the lock during a real run";
3. submits each observed issue through **`submitSignal`, the same Signal Gateway
   `continuity signal submit` uses**. There is no second ingress path, and the
   `mutation_authority: false` const, the envelope digest, the fingerprint
   deduplication and the trace parent all come from it unchanged;
4. renders the deterministic correlation (D-E);
5. exits 0, including when the tracker had **zero open issues** — a complete,
   successful observation of nothing, said in words and distinguished from a
   failure.

**A poll is not atomic, and that is the decision.** Each Signal is its own
transition, appended in its own write session. A poll interrupted halfway has
recorded exactly the facts it observed, and a re-poll is idempotent by
fingerprint. The cost — one ledger replay per issue — is bounded by the page
bound and is acceptable at this scale. Stating it here beats implying an
atomicity nothing provides.

**Order is deterministic:** issues are submitted in ascending immutable-id
order, computed by the adapter, never in the provider's response order and never
by timestamp.

**Propose-only is structural, not policed.** `packages/core/src/application/
tracker.ts` imports `submitSignal` and read-only queries and **nothing else**.
It has no access to `openCaseCommand`, `acceptCaseCommand`, or
`startRunCommand`, and cannot acquire it without an import somebody would have
to write. It is proven as a fact rather than claimed as a property: a test polls
a tracker with two issues and asserts the poll's **entire ledger footprint** is
`['signal.captured', 'signal.captured']`, and a re-poll's is two
`signal.deduplicated` and nothing else. A poll that opens a Case is
unrepresentable, not merely absent.

**One honest coupling, named.** The domain reads no filesystem, so the CLI lists
`.continuity/cases/*.case.json` and hands the names in as an input. They are
**candidates a human chooses between**, never one chosen for them, and a file
still has no authority by presence.

### D-C. The port and the one named adapter

A **tracker observation port** in `packages/core/src/ports.ts`, beside
`ModelInvocationPort` and `DelegatedWorkspacePort`: **one method**,
`observeOpenIssues(container)`, returning provider-neutral bounded records.
Nothing else. R6 §11.3's other six ports — `plan_effect`, `apply_effect`,
`reconcile_effect`, `validate_mapping`, `fetch_item`, `health` — are step 3's
and entry 8's. A port with one read method is what makes "the poll opens,
accepts and authorizes nothing" structural rather than policed: there is no
write method, and nowhere for one to be added.

**One adapter, named**, in `packages/runtime/src/github-issues-source.ts`, built
to `anthropic-messages-source.ts`'s pattern and for the same reasons:

- **REST, not GraphQL.** One bounded `GET` of the repository's issues, reading
  each item's `node_id` — the same immutable global identity GraphQL exposes as
  `id`. No query language, no GraphQL error envelope, no SDK: the published
  bundle declares zero runtime dependencies and this is one bounded request.
- **Pull requests are filtered out and named.** The REST issues endpoint returns
  pull requests as issues. An item carrying the pull-request marker is not an
  issue, is skipped, and the count of skipped items is stated in the readout.
- **Bounded everything:** `state=open`, one page at the provider's maximum
  (`per_page=100`), a deterministic sort (`sort=created&direction=asc`), a named
  response cap (1 MiB, read as text **before** parsing so the cap is real), and
  a 30-second request timeout. **No retries, no backoff, no streaming.** The
  model adapter has _no_ timeout; that asymmetry is filed as an observation
  here, not fixed.
- **Structural discard.** The response is parsed into exactly the five fields
  `ObservedIssue` declares. The body, labels, assignees, author, milestone,
  reactions and comment count die in the adapter — there is no field for them.
  The issue **body never leaves the adapter except as a digest**.
- **The credential is opaque:** it arrives from the composition root, goes into
  the request header, and appears in no port type, no event, no evidence
  payload, no span attribute, and no error message. Errors are built from the
  HTTP status and the provider's own bounded, sanitized `message`; request
  headers are never serialized.
- **Titles are sanitized and bounded** with the existing `sanitizeText` before
  they become a Signal's `summary`.
- **Order is ascending immutable-id order**, computed by the adapter, never the
  provider's response order and never a timestamp.
- **Unit-tested hermetically with an injected `fetchImpl`**, fifteen tests: the
  request shape, the auth header, the node-id read, the structural discard, the
  pull-request filter, the ordering, the more-pages answer, title sanitization,
  and every refusal.

**The API base comes from the environment** (`CONTINUITY_GITHUB_API_BASE`,
defaulting to `https://api.github.com`). This is the one place the chain's fake
reaches into the product's configuration, and the trade is stated rather than
hidden. It is justified independently of testing — GitHub Enterprise Server is a
real deployment and every GitHub client has this setting — and it is bounded: an
absolute `https://` URL, or `http://` restricted to a loopback host, with
anything else refused by name. The readout **always names the host it reached**,
so no poll is ambiguous about where the operator's credential went.

**More pages: the ambiguity resolves toward "there may be more".** A `next` link
in the `Link` header is the provider's own answer; a full page without one is
ambiguous, and the adapter reports it as "more may exist". Reporting "that is
all" would be the silent cap a bounded read may never make.

### D-D. The immutable external reference, and the version it moves

`signal-record.schema.json` gains **one optional, closed** object,
`external_ref`, defined once in `common.schema.json#/$defs` and `$ref`d from
both the accepted record and the ingress envelope's `data`:

| field                     | meaning                                                              |
| ------------------------- | -------------------------------------------------------------------- |
| `provider`                | enum, one value: `github`                                            |
| `container`               | the `<owner>/<repo>` the human named — **display, mutable**          |
| `item_id`                 | the **immutable provider node id** — the identity                    |
| `display_key`             | the issue number as a string — **mutable, labelled**                 |
| `url`                     | display and navigation only                                          |
| `observed_content_digest` | sha256 over the material fields (title and body), canonically joined |

Every field is **required** and the object is **closed**, which is what turns
D-A's cuts into facts rather than conventions: `role`, `connection_id`,
`account_or_site_id` and `observed_revision` have nowhere to land, and neither
does the issue body. A test walks all four and asserts each is refused.

**The version moved, under ADR-0025's own rule, applied as a test rather than
by guesswork.** The rule: the envelope version moves if and only if an addition
changes the admissible content of a shape whose `schema_version` is
version-ranged in the `oneOf`. The test computes which version-ranged branches
reach `common.schema.json#/$defs/external_ref` and finds **two**, of which only
one decides anything:

- `envelope_signal_captured` — a **current** shape, the one a poll writes. The
  rule fires here, so `CURRENT_EVENT_SCHEMA_VERSION` becomes **0.6.0**;
- `envelope_signal_accepted_through_0_3` — the frozen branch of the **retired**
  `signal.accepted` type, which happens to reference the same shared
  `SignalRecord`. No current-version envelope admits that type at all, so
  nothing can write an external reference through it. The test asserts that
  too, so the reasoning is checked rather than argued.

Because the change is **purely additive** — one optional field, nothing retired
or altered — **nothing froze**. No new `-through-<version>` schema was written;
the six still-writable version ranges simply widened to admit `0.6.0`, the six
frozen `-through-0-3` branches were untouched, and the branch count stayed at
twenty-two. A `signal.captured` with no external reference — every one written
in nineteen increments — is still valid at 0.4.0, 0.5.0 and 0.6.0.

**Procedure-definition stays 0.4.0, run-explanation stays 0.3.0, and the
semantic convention stays 0.3.0**: a poll adds no Procedure step, no explanation
field, and no span attribute — the existing signal attributes are what it sets.
A test states the first two so that moving one later is a decision rather than a
side effect.

**The Signal carries the reference; nothing else does.** No new noun (the nouns
stay at eight plus the Brief), no new event type, no new Decision kind, no new
Check, no new executor, no new run state.

**No ledger is converted and the one seam stays the only one.** Additive
widening means every committed line stays byte-identical and stays valid;
increment 16's conversion remains the only seam this project has ever made.

### D-E. The fingerprint, the edit, and the correlation

**The fingerprint is `github:issue:<node_id>`** — provider-scoped and built from
the immutable node id alone. The container is deliberately **not** in it: a node
id is already globally unique, and including a mutable `owner/repo` would make a
repository rename mint a second ask for the same issue. A test polls the same
issue through two different container names and asserts one Signal.

**An edited issue is the same ask.** The node id does not change, so the
fingerprint does not change, so a later poll records `signal.deduplicated` and
**no second proposal is made**. This is a statement about the product's model: a
Signal is the **ask**, and an edit changes the wording of an ask rather than
making a second one. Putting the content digest in the fingerprint would make
every typo fix a new proposal — precisely how a front door becomes a noise
source.

**The edit is still visible, without a new record.** The poll compares the
freshly observed content digest with the digest the remembered Signal recorded
and **says which it is** — "its content is unchanged since it was recorded" or
"its content has changed since it was recorded". That is a derived comparison at
the surface (§4.8: a derived listing is a query, not a store), and it adds no
event and no field. What the poll **cannot** say is _what_ changed; showing a
delta is entry 8's observation machinery and stays out. The readout says that
limit in words.

**The record remembers the ask as first observed.** A deduplicated observation
writes no new SignalRecord, so the ledger keeps the title it first saw, forever,
append-only. A test asserts exactly that: after an edited poll, one Signal, and
its summary is still the first title. The tracker owns the current text, and the
readout points at the url.

**The deterministic correlation, propose-only.** For each observed issue, in
order: **no Case cites its Signal** → propose, by printing the exact, runnable
`continuity case open --from-signal <sig-id> --from <path>` line together with
the sentence that **Continuity does not author a definition of done**, and
naming the committed proposals the project already carries as candidates;
**exactly one Case cites it** → name the Case and its acceptance and lifecycle,
and propose nothing; **more than one** → say so and propose nothing, because
ambiguity is reported and never resolved (R6 §11.5).

Correlation runs against the state as it stood **before** the poll, so a freshly
recorded ask is always uncited and says so.

**The poll has no privileged ingress, and that is falsifiable.** The envelope
the poll submits is exactly an envelope a human could have typed and validates
against the public `signal.schema.json`; `--format json` carries it per item as
`submitted_envelope`. A domain test resubmits one through `submitSignal` and
asserts it deduplicates, and consumer scenario n does the same through the
packed CLI. The envelope's `traceparent` is derived from the command's
correlation id and the fingerprint, so it is a real W3C value rather than a
fabricated one.

**The envelope's `source` names the provider and the container, not the host.**
`github:<owner>/<repo>`. The host the credential reached is an operational fact
of one poll and belongs in the readout; the record says nothing about
authentication (D-G).

### D-F. The scanner is untouched, and the proposal is byte-identical

No tracker field enters `ProjectProfileProposal`, `ProjectProfile`,
`profile-diff`, or the scanner's discovery. The **one** change inside
`packages/project/src/scanner.ts` is D-H's refusal, which fires only on a
**reviewed** environment list an operator supplied — so a default scan's output
does not move by one byte. A test in the same block asserts exactly that: the
refusal fires on a reviewed list, and a scan nobody reviewed still proposes
`['PATH', 'HOME', 'LANG']`.

The consequences that had to stay true, and did: `init` and `init --accept`
still refuse identically, Nestfolio's rescan still reports "no change", and this
repository's self-hosting fact 10 — _a fresh deterministic scan proposes no
change to the accepted Project Profile_ — stays green in `pnpm test:tap`.

### D-G. Where the credential lives — and how it never reaches a record, a prompt, or an agent

§4.6 already writes the rule in one line — _the owner's credentials live where
the OS keeps them, and never enter the ledger, the Profile, logs, prompts, or
any agent's environment_ — and it said the rule arrives at §6 step 3. **Step 2
arrived first, so the rule is now this increment's**, and §4.6 is corrected to
say so (D-P).

- **Continuity stores no credential, ever.** No keychain integration, no
  credential file, no `login` command, no `connection` record. Adding one would
  be storing what the OS already stores.
- **The credential is read from the environment at the moment of use**, in the
  **composition root only** — the `ANTHROPIC_API_KEY` precedent, unchanged, and
  guard 11 now covers it by name.
- **Two variables, resolved in order: `CONTINUITY_GITHUB_TOKEN`, then
  `GITHUB_TOKEN`.** This revises the design session's first answer, which was
  the product-namespaced name **only**, and the revision is recorded because the
  reasoning changed under a fair test: _every consumer's owner or developer has
  to do this too, and it has to be explainable in one line of the README._
  `GITHUB_TOKEN` is the ecosystem's de facto standard — what a developer already
  has, what CI already injects, what nearly every GitHub-reading CLI reads.
  Refusing it would tax every consumer's onboarding to defend against a thin
  hazard: a poll is **read-only and always typed by a human at a container they
  named**, so an ambiently present token makes a command the operator invoked
  succeed rather than making anything happen by surprise. The product-namespaced
  name stays **first** so a deliberate, unambiguous handover always wins — the
  same order and the same reason `gh` resolves `GH_TOKEN` before `GITHUB_TOKEN`.
  **Step 3 must decide this again, and probably differently:** the fallback is
  admitted here for a command that only reads.
- **Continuity does not tell the operator where to keep it, and cannot see where
  they did.** The refusal and the README name the ordinary routes without
  ranking a platform: the GitHub CLI (`GITHUB_TOKEN=$(gh auth token) …`), an OS
  keychain, a shell/`direnv` environment file, or a secrets manager. **No
  macOS-specific command is the documented route.**
- **Absence is a refusal, not an anonymous read.** A poll with no credential
  fails closed, names both variables and the rule, and reads nothing. Continuity
  does not read a tracker anonymously, because then the record would not mean
  "the owner's authenticated read of a container they can see".
- **The record says nothing about authentication.** Not a field, not an event,
  not "a token was present". The record is about the **ask**. Authentication
  appears in exactly two places: a refusal when it is missing, and the readout's
  sentence naming the host reached and stating that the credential came from the
  environment at the moment of use and is in no record.
- **The refusal names the least privilege the command needs**, in the provider's
  own vocabulary: read access to issues on **the one container being read** — a
  fine-grained token scoped to that repository, Issues: read — and it says a
  broad account-wide token buys the operator nothing here. **One credential per
  container is the operator's own hygiene, and the product deliberately does not
  model it:** one variable, one container, one invocation, and the mapping lives
  in the operator's shell. The moment Continuity would have to hold a table of
  container-to-credential it has acquired the `connection_id` D-A cut. That
  moment is §6 step 4.
- **One honest interaction with step 1.** A credential kept in a plaintext file
  inside the consumer's own repository root (`.env` and its kind) is reachable
  by a **delegated worker**: the clone keeps its `origin` remote by design
  (ADR-0025 D-C), and scenario m proves a stand-in walking back through it into
  the source tree. §9's admission covers this in general terms, but the specific
  path is now short enough to name, and the environment-at-the-moment-of-use
  route closes it at no cost — the second reason it is the documented one.
  Continuity cannot and must not check where the operator's shell got the value;
  the recommendation is documentation, never a product refusal.

### D-H. The guard surface, and the one new product refusal

The guard count goes from eleven to **thirteen**, and each change is
load-bearing:

1. **Guard 8 learned the provider's token shapes.** It matched only the model
   provider's key shape. It now also matches a fine-grained token and the five
   classic prefixes, **assembled from fragments** exactly as the existing
   needles are — written out whole, the guard file would match its own guard.
2. **Guard 9's allowlist gained the tracker adapter, and its sentence got
   honest.** "The only network reach is the single named live adapter" is now
   "the only network reach is the **2** named live adapters
   (`anthropic-messages-source.ts`, `github-issues-source.ts`)" — the count is
   computed and printed, so a third would be a visible decision rather than a
   quiet edit. The node network builtins stay banned everywhere under
   `packages/` and `apps/`.
3. **Guard 11 covers both credentials.** "Nothing outside the composition roots
   reads **the** provider credential" became "**a** provider credential", over
   three needles — the model key and the tracker's two names — with the same
   allowed files and nothing new.
4. **Guard 12 is new: no reviewed `env_allowlist` in any tracked file or
   committed record names a credential Continuity reads** — structurally over
   every `env_allowlist` array in every committed JSON document, and textually
   over the `--command-env` flag a human would type into a fixture or a script.
5. **Guard 13 is new, and it is this increment's own job made structural: the
   poll reaches nothing that opens, accepts, or authorises.** The module
   `continuity poll` is implemented in may not import `cases.js`, `runs.js`,
   `onboarding.js`, or `procedures.js`. A type checker cannot express "this
   module may not import that one", so a guard does — and the ledger-footprint
   test proves the same property from the other side.

**And the product itself refuses it**, in `#reviewedEnvAllowlist` beside the
existing name-shape refusal, at `init` and `init --accept` identically. This is
what turns §4.6's clause _"never enter … any agent's environment"_ from prose
into a rule a consumer cannot break by review: a worker's environment is built
from the reviewed allowlist, so the allowlist is the only door, and the door is
now shut by name. The refusal quotes the variable and the rule, and points at
the remedy — _give the command a credential of its own, under a name Continuity
does not read_.

**The limit is deliberate and stated: this is not a secret detector.** It names
the three variables this product reads — `CONTINUITY_GITHUB_TOKEN`,
`GITHUB_TOKEN`, `ANTHROPIC_API_KEY` — and nothing else. A consumer's own
`AWS_SECRET_ACCESS_KEY` is theirs to reason about, and a refusal that guessed at
what looks secret would be a rule nobody could predict.

**All three new guard behaviours were shown to fail**, against throwaway
violations that were removed immediately: a record carrying a token-shaped
string (guard 8), a record handing `GITHUB_TOKEN` to a bound command (guard 12),
and the poll module importing `./cases.js` (guard 13). A guard that cannot be
shown to fail is decoration.

The poll itself spawns no child process, so nothing inherits its environment
from it.

### D-I. The poll's refusals, by name

Each names the rule, fails closed, and records nothing. All six exit **2** — the
code that already means "the command could not be carried out; no state
changed", which is exactly true of every one of them:

1. **no credential in the environment** (D-G) — names both variables, the rule
   that Continuity stores none, and the least privilege the command needs;
2. **the container argument is not `<owner>/<repo>`** — judged in the provider's
   own name shape, before anything is built;
3. **the API base is neither `https://` nor loopback `http://`** (D-C);
4. **the provider answered non-2xx** — the status and the provider's own
   bounded, sanitized message, and nothing recorded;
5. **the body is not the shape the adapter requires, or exceeds its cap** —
   including a body that is not JSON, a page that is not an array, an entry
   missing its node id, and a body over 1 MiB, which is discarded unparsed;
6. **no accepted Profile** — the existing refusal, unchanged, and it fires
   before the read, so a project with no reviewed configuration never reaches
   the provider at all.

And the standing one, structural rather than checked: **the poll opens,
accepts, and authorizes nothing** (D-B).

A seventh case is deliberately **not** a refusal: a second positional argument
is refused at parse time with "a poll reads one container", because quietly
reading one of two is worse than reading neither.

### D-J. What the readout says, and what it may never say

In order: the host reached and the container read, with the credential sentence;
how many items the one page held, how many were issues, how many were pull
requests skipped, and **whether more exist** — never a silent cap; then per
issue in stable order, the display key **labelled as the number the tracker may
change**, the immutable id, the title **labelled observed**, the url, and the
outcome (recorded with its Signal id, or the same ask already recorded, with the
content comparison); then the correlation (D-E); then the closing sentence that
nothing was opened, accepted, or authorized, and that a Signal is an ask that
carries no authority.

An empty tracker gets its own sentence — _"No open issues. That is a complete
observation of nothing, not a failure"_ — because a successful read of nothing
and a failed read must never look alike.

**It may never read as** "the issue is tracked", "the Case is linked", "this is
now scope", "verified", or anything that presents an external mutable field as
accepted scope (R6 §11.9's own rule).

`continuity inspect signal` shows the external reference with the same labels,
in the style `inspect case` already uses for a reported model: a sibling
`external_ref_note` naming which field is the identity, which two are mutable
display, that the summary is the title **as observed** when the Signal was
recorded, and that the whole thing carries no authority.

### D-K. The proof in the chain: consumer scenario n and demo scenario P

Hermetic, `$0`, no model — for everything except D-L's one authorized act.

**The fake tracker is a real server on loopback, and that is deliberate.** A
harness primitive starts a bounded HTTP server on `127.0.0.1` at an ephemeral
port, serving canned GitHub-shaped JSON, and stops it at the end. It lives in
`tools/`, which guard 9 does not scan and never has (`tools/live-test` is the
precedent): the ban on `node:http` is a rule about the **product**, and this is
a test fixture.

**Say the consequence plainly: `pnpm verify` now makes real HTTP requests to
loopback, and still makes zero external requests.** The chain remains runnable
on a machine with no network.

The alternative — a "recorded tracker" channel reading a consumer file,
mirroring `recorded-answers.json` — was considered and rejected: it would put a
fixture channel into the **product**, and an adapter proven against a stub is
proven against the stub. A fake over a real socket proves the request the
product actually makes, and scenario n asserts exactly that: the method, the
path, `state=open`, `per_page=100`, `sort=created`, `direction=asc`, and that
the credential arrived as a header and appears in no URL.

**The tracker runs in its own process, and it has to** (deviation 3). Both
runners drive the packed binary with `spawnSync`, which blocks the parent's
event loop for the whole of a child's life, so a server living in the parent
could never answer the request the child makes. The state it serves is a file
the parent rewrites between polls; the requests it received are a file the
parent reads.

**Consumer scenario n — the front door** (packed CLI, black box, a–m
byte-untouched): 38 assertions, taking the total from 367 to **405**. It drives
**both surfaces** — the readout a human reads and the `--format json` a program
reads — and requires them to agree. It proves: two issues become two Signals and
the pull request is skipped and named; the poll's entire ledger footprint is
`signal.captured` twice and nothing else; a second poll of unchanged issues
records nothing new and its footprint is `signal.deduplicated` twice; a poll
after an edit deduplicates and **says the content changed** while the record
still remembers the ask as first observed; the issue body reached the record
only as a digest; the credential appears in no file under `.continuity/` and in
no output, and reached the fixture only as a header; an envelope from
`--format json` resubmitted by hand deduplicates; a person writes the definition
of done and the Case cites the polled Signal, after which a later poll names
that Case and proposes nothing; the readout never reads as "tracked", "linked",
"scope" or "verified"; and every refusal a fixture can produce — 401, 404, a
body over the cap, a body that is not a page, a bad container, a forbidden API
base, and a missing credential — refuses **by name** and records nothing, with
the ledger asserted unchanged across all seven.

**Demo scenario P — the front door, in plain words.** The fixture tracker is
**visibly labelled** as a fixture running on this machine, and the narration
says nothing left the computer. It ends the way the product sentence now reads
for the first time: a tracker coordinated an ask, Continuity recorded it, a
**person** decided what done means and authorized the work, and the declared
Checks verified it. "All fifteen endings" became **sixteen**, and the closing
paragraphs gained scenario P's own — including the honest one: **Continuity did
not write the definition of done, and it never will.**

Scenarios **a–m** and demos **A–O** are **byte-untouched**. The only line
removed anywhere in either runner is the demo's shared ending count.

### D-L. The one authorized real act: a real poll of a real tracker

**Decided, not asked** — spending and real acts are authorized standing.
Performed **once**, after the whole hermetic chain was green, through
`pnpm poll:real-tracker` (`tools/real-consumer/poll-real-tracker.mjs`), beside
the existing opt-in act and deliberately **not** wired into `pnpm verify`.

It ran in a **fresh temporary project the script created and destroyed** —
`git init`, `continuity init --accept`, poll, print, dispose. **No consumer
repository was involved at all**: not Nestfolio, not this one. What was under
test is the adapter against the real provider, not a consumer.

Three gates, each refusing loudly rather than skipping, and each exercised
before the act: `CONTINUITY_REAL_TRACKER=1`, `CONTINUITY_REAL_TRACKER_CONTAINER`
naming an `<owner>/<repo>`, and a credential in the environment. **No container
and no path is encoded in any file here.** The credential reached the session
from a file outside both repositories, mode 600, read at the moment of use; it
was never pasted into the conversation, never echoed, and never written into any
file in this repository.

**The record, verbatim:**

```text
── The poll: continuity poll fabio-vitali/continuity

Read fabio-vitali/continuity at api.github.com.
  The credential came from the environment at the moment of use. It is in no record,
  and Continuity stores none of it.

One page: 0 items, of which 0 are issues and 0 are pull requests, skipped — a pull request is not an ask.
  That is every open issue the provider reported.

No open issues. That is a complete observation of nothing, not a failure —
the read succeeded and there was nothing to record.

Nothing was opened, accepted, or authorized. A Signal is an ask, and it carries no
authority: what a Case means by done, and whether any work is authorized, stay a
person's to say.

── exit 0, 0.6 s
```

**What it proves, and nothing more.** Authentication against the real provider:
the read of `fabio-vitali/continuity` at `api.github.com` succeeded, so the
credential in the environment was accepted and the operator can see that
container. The provider reported **zero open issues**, so what was exercised is
the **empty-result path on the real path** — a complete, successful observation
of nothing, distinguished in words from a failure, exiting 0. The page bound
reported no further pages. The ledger of the temporary project recorded **no
signal events**, and evaporated with the project.

**What it does not prove.** Nothing about reading an actual issue: not a real
node id, not the pull-request filter on the real path, not a real title through
`sanitizeText`. That is a real branch and it is a thin one, and it is thin
because the two containers the owner has are both empty. Reading a real issue
needs a container with one, and **creating an issue to make the act stronger is
publishing**, which is Fabio's to request and was not performed.

**Nothing was written to GitHub.** One bounded authenticated `GET`. No issue,
comment, label, or any other artifact was created.

**The honest limit on the tool itself:** this opt-in script is **not** covered by
the arc proof, unlike the delegated-run runner. It is also far thinner — one
command, no Procedure, no Run, no consumer — and the same command against a
fixture is proven in the chain by consumer scenario n.

### D-M. A defect the real act surfaced, repaired red-first

The real path surfaced **one narration defect**, and it is exactly the kind a
fixture could not: every hermetic page has a pull request on it, so no test had
ever rendered a page with none.

The empty tracker produced:

```text
One page: 0 items, of which 0 are issues and 0 are pull requests, skipped — a pull request is not an ask.
```

Every word of that is true and the whole sentence is about nothing. The wording
guard is not only about over-claiming; a readout earns its place by saying what
happened.

Repaired **red-first**. A new `apps/continuity/src/render.test.ts` pinned the
failure first:

```text
× says a page held nothing without mentioning what was not on it
  AssertionError: expected 'Read octo/tiny-orders at api.github.i…' to contain 'One page: nothing at all.'
× names pull requests only when the page held one
  AssertionError: expected 'Read octo/tiny-orders at api.github.i…' to contain 'One page: 1 item, and it is an issue.'
```

An empty page now reads _"One page: nothing at all."_, and the pull-request
clause appears only when the provider actually returned one. It is a **repair**:
one pure function, no new field, no new surface, no change to what is recorded.
The full hermetic chain was re-run afterwards and is green.

**No second real poll.** D-M permits one only when the first failed for a
machinery reason and the fix is what makes it possible. The first exited **0**;
re-running for a prettier transcript is precisely what that rule forbids. The
transcript above is therefore the pre-repair one, and it stays.

One more thing the real act settled without a test: **guard 11 caught the new
runner** reading the credential for its presence gate, and the runner now sits
in the allowlist beside the two live tests — the same category, an opt-in
fixture's own composition root. No file under `packages/` or `apps/` gained an
exception, and none ever has.

### D-N. Nestfolio: no act at all, for the second increment running

In this phase Nestfolio is **read-only evidence**: no file written, nothing
committed, no acceptance, no ledger capture, and it was not even read. It stands
at **nine unpushed commits with a clean tree**, exactly where increment 19 left
it.

D-A's cut of the Profile-declared connection is what keeps that true. A tracker
field in `ProjectProfileProposal` would have put a discovered value into
Nestfolio's next rescan, and its accepted Profile would have had to be
superseded before its next real run — for a field it does not use.

The real act deliberately involved **no consumer at all** (D-L), which is the
other half of the same decision: what was under test is the adapter against the
real provider, and a consumer would have added nothing to that and risk to the
rest.

### D-O. Self-hosting: eleven facts, and this increment's own Case

**Eleven, no twelfth, with the reason said.** This increment writes no new
committed record in this repository beyond its own Case and ledger lines: the
real act's record evaporated with its temporary project, and nothing here
changes what this repository's own `.continuity/` holds. The candidate twelfth
("every committed Brief still hashes to the digest its acceptance recorded") is
still earned the day this repository delegates on itself. Guard 8's, 12's and
13's coverage is already inside fact 6 ("the boundary guards pass"). The count
is not a score: 13 and 15 declined one, 14 earned one, 16 re-shaped one, 17, 18,
19 and 20 declined one.

**This repository's increment-20 Case:** committed proposal
`.continuity/cases/increment-20.case.json`, the same **eleven** conditions,
opened with `case open --from` (invoked once), accepted with the human-floor
Decision, and run on the already-accepted
`project.increment-is-complete@1.0.0` — **bytes and digest untouched**. The ADR
number derives as increment + 8 → **28**; no constant in `tools/self-host/`
changed.

`run-c9dd063a6d4e` verified **eleven of eleven**, each Check reading its own
named assertion with its own Proof, and completed the Case.

**Fact eleven is untouched**: no ledger was converted, no shape frozen, and the
one seam stays the only one — the envelope's move to 0.6.0 was purely additive,
so every committed line stayed byte-identical and stayed valid. The ledger now
holds **489 events**.

### D-P. The documents this increment corrects

All status and scope corrections, not re-readings:

- **§4.6** — the credential rule arrived at **step 2**, not step 3. "Continuity
  holds no credential at all today" is replaced by what is true: it **stores**
  none and reads one from the environment at the moment of use, in a composition
  root only — now **enforced** by the product's own refusal and by guards 11 and
  12 rather than described.
- **§4.7** — "Signals without trackers" became "Signals, with one tracker": a
  poll exists and what it does and does not do is stated, a Signal is still an
  ask, and there is still no webhook, inbox, delivery receipt, cursor, second
  page, or timer.
- **§6** — the header note now says Flow 1 is **half built**, and "no line has
  been built toward any of them" is accurate for **steps 3 and 4 only**. Step 2's
  bullet gained "landed in increment 20 (ADR-0028)" with what makes it
  propose-only.
- **§7** — the header records that entry 4 landed in increment 17 and entry 7 in
  increment 20, and **entry 7's row** reads `Fired 2026-07-28; landed in
increment 20 (ADR-0028)`, naming what arrived with it and what stayed cut.
  **No trigger's wording moved, nothing left the ledger**, and entry 8 keeps its
  own observed trigger.
- **§9** — two trades added: the tracker credential is read at the moment of use
  and stored nowhere, so the honest protections are a bounded scheme and a
  printed host rather than a boundary; and a credential in a plaintext file
  inside the operator's own repository root is reachable by a delegated worker
  walking back through the clone's `origin` — §9's existing admission with a
  shorter path than it had before step 1 shipped.
- **The CLI help text**, where it enumerates commands: `continuity poll` with
  the token, the least privilege, and the sentence that it opens nothing.
- **The README gains "Connect your tracker"** — the consumer's own onboarding,
  and the first product surface a third party reads. One command; the token in
  one line; the minimum privilege in the provider's own vocabulary; where to keep
  it, listed without ranking a platform, with the sentence that Continuity stores
  none of it; the delegated-worker caution; and the limit that matters most,
  said plainly.
- `docs/product/` and `docs/architecture/` were checked for any remaining
  sentence claiming Continuity cannot see a tracker. There is none.

## Mechanical deviations from the implementation handoff

**1. The redaction layer could not redact the tracker provider's own token
shape, and it was repaired red-first.** The handoff plans no change to
`sanitize.ts`. A test asserting that an unreachable-provider message carries no
credential failed:

```text
AssertionError: expected 'The tracker at api.github.com could n…' not to contain 'github_pat_11ABCDEFG…'
Received: "The tracker at api.github.com could not be reached: connect ECONNREFUSED
127.0.0.1:443 (using github_pat_11ABCDEFG0123456789012345678901234567890123456789).
Nothing was recorded, and nothing falls back."
```

The cause is one character. `SECRET_PATTERNS`' third needle is
`/\b[A-Za-z0-9_-]*(?:sk|pat)-[A-Za-z0-9_-]{16,}\b/g` — it requires `pat-` with a
**hyphen**, and every GitHub token uses an underscore (`github_pat_…`, `ghp_…`,
`gho_…`, `ghs_…`, `ghr_…`). This is a defect on the **shipped** path, not a new
one: a worker's stdout, a test's log, or a command's stderr could already carry
a GitHub token into a sanitized preview, and increment 20 is simply the first
increment to point a test at it.

Repaired at the redaction layer rather than at the one call site, because that
is where the rule lives, with a new `sanitize.test.ts` pinning every credential
shape this product can meet. It is a **repair**, not a capability: two needles,
no new field, no new surface, no format change.

**2. One test outside this increment's subject needed one line.**
`studio-fixture.test.ts` compiles `signal.schema.json` standalone; now that the
envelope references the shared definitions, the test adds `common` to its Ajv
instance exactly as the run-explanation test beside it already does.
`cli.test.ts`'s byte-identical-ledger assertion moved from `"0.5.0"` to
`"0.6.0"`, which is the version move itself.

**3. The fixture tracker had to be its own process, and the first attempt
proved why.** The handoff says "a new harness primitive starts a bounded HTTP
server on `127.0.0.1`", which reads as in-process. It was written that way, and
scenario n's first poll failed:

```text
✗ `continuity poll` succeeds against a tracker — {
  "message": "The tracker at 127.0.0.1:52511 could not be reached: The operation
  was aborted due to timeout. Nothing was recorded, and nothing falls back."
}
```

Both runners drive the packed binary with `spawnSync`, which blocks the parent's
event loop for the whole of a child's life — so a server in the parent can never
answer the request the child makes. The primitive became two files: a server
that runs as its own process, and a parent-side control that rewrites the state
it serves and reads the requests it received. The refusal message in that
failure is worth keeping: the product's own timeout and fail-closed behaviour
are what made a harness defect legible in one line.

**4. Scenario n's own negative test had to assemble a variable name from
fragments.** The new guard 12 flagged the assertion that proves the product
refuses a credential in a reviewed environment, because the test typed
`--command-env test=PATH,HOME,GITHUB_TOKEN` literally. Rather than weaken the
guard with an exception, the test builds the name at runtime — this repository's
standing convention for naming a credential in a tracked file, already used by
guard 8's own needles and by every test credential. Guard 12 keeps **zero**
exceptions.

## Consequences

### Positive

- **The product sentence is true end to end for the first time.** "Trackers
  coordinate what teams want to do" was empty for nineteen increments. A tracker
  now coordinates an ask, Continuity records it, a person decides what done
  means and authorises the work, and the declared Checks verify it — demo
  scenario P walks exactly that.
- **Invariant 2's word "automatically" became true of something, and its second
  half became structural.** Signals are now captured, deduplicated, correlated
  and proposed automatically from an external source — and the module that does
  it cannot reach anything that opens, accepts, or starts. Two independent
  proofs: guard 13 over the imports, and a ledger-footprint test over the record.
- **One ingress, provably.** A polled envelope is an envelope a human could have
  typed, and both the domain tests and consumer scenario n resubmit one by hand
  and watch it deduplicate. There is no second gateway to keep honest.
- **The credential rule is enforced rather than promised.** §4.6's clause "never
  enter … any agent's environment" is now a refusal a consumer meets at `init`,
  because a command's environment is built from the reviewed allowlist and the
  allowlist is the only door.
- **The redaction layer got a genuine repair** it needed on the shipped path,
  found by a test rather than by an incident.
- **Guards went from eleven to thirteen**, and guard 9 now computes and prints
  its own count, so a third network reach cannot arrive quietly.
- **The chain grew 38 assertions (367 → 405) and a sixteenth demo ending**,
  while a–m and A–O stayed byte-untouched.

### Costs and risks

- **`pnpm verify` now makes real HTTP requests to loopback.** Zero external
  requests, and the chain still runs on a machine with no network — but the
  claim "hermetic" now means "loopback only" rather than "no sockets", and that
  had to be said out loud rather than left to be discovered.
- **The fake tracker is built by the same repository that builds the adapter.**
  This is the arc proof's sharpest standing limit, in a new place. The one real
  poll narrows it a little and does not remove it.
- **The real act is thin.** One provider, one container, zero open issues. It
  proves authentication and the empty-result path and nothing about reading an
  actual issue, and it is not covered by the arc proof.
- **`GITHUB_TOKEN` is accepted as a fallback.** A read-only command run by a
  human at a container they named makes an ambiently present token benign; a
  credential that can write is a different question, and step 3 must decide it
  again.
- **A poll is not atomic.** Each Signal is its own transition. The cost is one
  ledger replay per issue, bounded by the page bound — stated rather than hidden.
- **One bounded page only.** A repository with more than a hundred open issues
  is read partially, and the readout says so. Following pages is entry 8's.
- **The domain gained an input the surface computes** (the committed Case
  proposals). Small, and named, but it is a coupling that did not exist before.

## What this increment does not demonstrate

**Exercised:** invariant 2 — Signals may be captured, deduplicated, correlated
and proposed automatically and never gain authority — **for the first time from
an external source**, on the hermetic path and once on the real one. Invariant
3's deduplication across polls of the same tracker, and across an edit.
Invariants 4 and 6, unchanged, in the demo's closing arc and in this repository's
own increment-20 Case.

**Not demonstrated:** the feedback loop and its guards (invariant 7), Run resume,
semantic scan suggestions, Context Packs or Areas, escalation, retry, promotion
or learning, HTTP/SSE/MCP/Studio-on-runtime, the SQLite read model, OTLP export,
or multi-writer concurrency. The grounding Check still verifies quotation only.

**What this increment specifically does not prove.** It does not prove Continuity
can act on a tracker: it reads, and step 3 owns writing. It does not author a
definition of done and never will. It does not follow a second page, see a closed
issue, notice a deletion, or tell you what an edit changed. Its opt-in real act
is one poll, one provider, one container, and is not covered by the arc proof.
And the fake tracker is built by the same repository that builds the adapter.

**No unattended consumer exists:** every Signal and every Run in every ledger was
started by a human at a keyboard, and every commit in every tree was made by a
human hand. **A poll is a command a human typed**, and what it produced was an
ask with no authority.

**Continuity invoked no model and spent nothing.** The one real act was one
bounded authenticated `GET`.

## The increment-21 candidates

1. **§6 step 3 — minimal external effects** (§7 entry 6, fired), and the next
   step in the standing build order: the runner — never the agent — pushes the
   candidate branch and opens the pull request under the **same per-run Decision
   that authorized the run**, which says so in words before the run. The merge
   stays human.

2. **The credential question step 3 must decide again, which this increment
   files as the sharper version of one already asked.** Step 2 needs a
   credential that can only **read issues**; step 3 needs one that can **write a
   branch and open a pull request**. Those are two different powers, and step 3
   therefore has to decide whether they are **two credentials** — and if they
   are, whether the product **names which one it is using for what**, because
   the per-run Decision has to say in words what the push is authorized to do,
   and "the token could also close your issues" would make that sentence false.
   D-G's read-versus-write filing is the other half of this. **Nothing of it was
   built here:** step 2's credential is read-only and one variable, and that is
   the whole of it.

3. **A real issue on the real path.** The one real poll exercised the
   empty-result branch because both containers the owner has are empty. One open
   issue in one of his own repositories would make the next real act read a real
   node id, a real title, and the pull-request filter on the real path. Creating
   one is **publishing**, so it is his to do, not a session's.

4. **The model adapter has no request timeout**, and the tracker adapter does.
   Filed as an observation here rather than fixed: it is a one-line asymmetry on
   a path that has never hung, and it belongs to whichever increment next opens
   that file.

5. **A tracker container in accepted configuration** — cut here with its reason
   (D-A), and filed with **§6 step 4**: a timer needs a stable container, and
   that is the increment that will want it, along with the
   container-to-credential mapping D-G deliberately left in the operator's
   shell.
