# ADR-0031: The Runtime-Backed Studio — A Second Reader, and No Second Writer

- Status: **Accepted** (2026-07-28; the increment-23 completion report was approved)
- Date: 2026-07-28
- Scope: increment 23 — **§7 entry 12**, in the minimal form §6's fourth
  destination describes. Studio becomes a rendering of this project's real
  records, produced by `continuity studio` as a self-contained HTML file and
  opened over `file://`. One new application query, one typed snapshot DTO, one
  CLI verb, four views, twelve wording rules, a fifteenth boundary guard, and
  the retirement of the Stage-0 fixture model. **No server, no write path, no
  live updates**, and therefore **no firing of §7 entry 11**.
- Supersedes nothing. Extends ADR-0030 (continuous operation, and where C3
  lands) and marks it **Accepted**. Builds the first half of a sentence
  **ADR-0003** wrote in Stage 0.

## Why this increment exists

> **This increment gives the record a second reader. It gives it no second
> writer.** Studio shows this project's real Signals, Cases, Runs, Decisions and
> Checks, from the real ledger, through the same application queries the CLI
> already uses. It decides nothing, it serves nothing, and it opens no socket —
> it is a page the product writes and a person opens.

Increments 20, 21 and 22 landed §6 steps 2, 3 and 4. Each added one capability
to a CLI that already existed. This one is different in kind: it adds a **second
surface**, and the operating contract has said since Stage 0 that _"every UI,
CLI, HTTP, and later MCP surface invokes the same application commands and
queries"_. That sentence has never been tested, because there has only ever been
one surface.

**The invariant statement: no invariant is newly exercised, and that is the
point.** The claim under test is architectural — one application layer, two
surfaces (ADR-0003) — not behavioural. Two things are worth stating beside it.
**Invariant 2**'s line is held **structurally** rather than narrated, because the
surface has no commands at all: there is nothing on the page that could gain
mutation authority, because there is nothing on the page that acts. And
**invariant 3** is the rule every wording decision in D-G derives from, because
**a badge is a claim compressed until its qualifications are gone.**

## D-A. What increment 23 takes, and what it cuts

**Taken:** read-only, and no server, as **one decision** (D-B, D-C); entry 11's
disposition, resolved explicitly (D-D); one snapshot query and two renderings
(D-E); the `continuity studio` command and where its file goes (D-F); the wording
rules for a visual surface, decided before any component existed (D-G); the
printed command line, so the page proposes and the person acts (D-H); the
retirement of the fixture Studio and of the whole Stage-0 fixture model (D-I);
four views and what is deliberately not a view (D-J); the noun budget and the
invariant statement (D-K); a **fifteenth** guard (D-L); consumer scenario **q**,
the E2E rebuilt over a real ledger, and the rule that no Studio test input is
hand-authored (D-M); demo scenario **S** (D-N); accessibility as practice, not as
a gate programme (D-O); the three named candidates, each disposed (D-P); no real
act (D-Q); self-hosting at eleven facts (D-R); and the documents (D-S).

**Cut, each with its reason recorded:**

- **a local HTTP server, a socket, a session, a bootstrap token, CSRF, origin
  checks, CSP, rate limits** — the catalog's whole R7 §12.6 apparatus. Nothing
  ships that needs it (D-C);
- **any write path from the browser**: no button records a Decision, no control
  starts a Run, no form exists in the artifact at all (D-B);
- **live updates**: no SSE, no polling, no websocket, no watcher. Refresh means
  running the command again, and the page says so (D-C);
- **R8's Attention queue as a destination**, and the seventeen-kind taxonomy §8
  deletes. A "needs your judgment" listing is a filter over Cases and Runs, not a
  fifth view (D-J);
- **a Projects index, federation, cross-project views, system health, connector
  health, replication state** — one project, one machine (§7 entry 10 untouched);
- **the WCAG gate programme**, automated accessibility gates, 400% zoom tests and
  virtualized logs — §7 entry 13, whose trigger has not fired (D-O);
- **the SQLite read model** (entry 18), a saved-view manager, a command palette,
  global search, a verbosity selector, an icon library;
- **a new public schema or contract version**. The snapshot is a typed DTO
  assembled from records that already have canonical schemas (D-E);
- **any new noun, event, record, Decision kind, Check, run state, reason code,
  executor, or exit code.** One CLI verb is added and it is the only one (D-F);
- **a real act of any kind**, and **any act in Nestfolio** (D-Q).

Nothing was removed from the deferral ledger and nothing was added to it.

## D-B. Read-only, and why that is one decision with the transport

**Decided: read-only.** Studio shows this project's real Signals, Cases, Runs,
Decisions, Check results and accepted Profile, from the real ledger, through the
application queries the CLI already uses. It records nothing.

The reason is not caution, and it is not only sequencing. **Read-only and
no-server are the same decision, taken once**, and the dependency runs in both
directions:

- a browser cannot record a Decision without something to send it to, so the
  write path **requires** the server, which requires R7 §12.6's whole
  authentication apparatus;
- a read-only surface has **no use** for the server: a read-only socket and a
  read-only file answer identical questions, so building the socket now would be
  building transport for a capability this increment has decided not to ship.
  That is scaffolding, and the anti-ratchet rule refuses it.

There is a second reason, and it is about the floor rather than the machinery.
Invariant 4's human floor is not only "a human recorded a Decision" — it is a
**deliberate** act: `case accept <case-id> --reason <code>`, in which the person
types the Case's identity and names why. A button is one click, and `--actor` is
an unauthenticated display claim on either surface (§16.2, §7 entry 11). At a
terminal the OS user boundary carries that weight because possession of a shell
is the authentication. In a browser reaching a socket it does not, and the
product would be unable to tell a Decision made by the operator from one made by
a page the operator happened to visit. **Putting the floor behind a browser
button is a product decision that deserves its own increment, its own
authentication story, and its own headline.**

**Filed, with its trigger:** the write path — Studio records a Decision —
arrives with entry 11 in full (a local API, a session, an origin story) and is
the Studio's own next increment. Its trigger is Fabio asking for it, or the first
user who will not operate a CLI.

## D-C. The transport: no server, and a page the product writes

**Decided: no server, no socket, and no network reach of any kind.**
`continuity studio` builds a **self-contained HTML file** — every byte of markup,
style, script and data inlined, no external reference of any kind — and writes it
to disk. A person opens it in a browser over `file://`. Refresh means running the
command again, and the page says so in its own header.

Four reasons, in order of weight:

1. **It is what this product's own scale argument chooses.** §2 says nothing in
   the core defends against teams, attackers, second machines or hostile agents.
   A loopback socket does not merely fail to defend against an attacker — it
   **creates** an attacker path that did not exist, because every page the
   operator's browser loads can reach `http://127.0.0.1:<port>`. A file on disk
   under the operator's own OS user creates no such path: it is readable by
   exactly what can already read `.continuity/ledger/events.jsonl`.
2. **It keeps §4.8's sentence true.** _"There is no HTTP server, so there is no
   local-web-auth problem to solve — the OS user boundary is the security model,
   stated plainly."_ That sentence survives this increment, and the increment
   says **why** it survives rather than deleting it (D-D).
3. **Guard 9 already says so.** The guard bans `node:http`, `node:https`,
   `node:net` and `fetch(` everywhere under `packages/` and `apps/`, with an
   allowlist of exactly three outbound live adapters and **no allowlist at all
   for the node builtins**. A server would require weakening a boundary guard in
   an increment whose subject is a UI. Under this design guard 9 is untouched and
   becomes a **structural** guarantee about Studio: the browser bundle cannot
   call `fetch`, so it cannot become a client of anything.
4. **Nothing needs live updates.** A Run is synchronous and in the foreground of
   the terminal that started it. And since C3 a short read command succeeds while
   a Run executes, so the page can be regenerated mid-Run — which consumer
   scenario q proves.

**The costs, stated rather than discovered.** They go in §9 too:

- the page is a **snapshot**, not a live view. Something that happened after it
  was generated is not on it, and the only cure is running the command again;
- it is a file on disk, readable by anything running as the operator — the same
  exposure the ledger has always had, now in a second place, and it carries
  whatever the queries already sanitize and nothing more;
- a rendering can mislead in ways a paragraph cannot, and the mitigation is a
  rule set and tests over rendered output (D-G, D-M), not a boundary;
- a person who will not operate a CLI **still cannot operate Continuity**. Entry
  12's trigger has two clauses and this increment fires only the second.

## D-D. Entry 11: not fired, with the reason, and no trigger wording moved

**Decided: entry 11 does not fire, because what ships is not a surface that
receives commands.**

Entry 11's mechanism is _"One authenticated local API: sessions, CSRF, origin
checks, MCP surfaces"_. Authentication is a question about who is asking. **A
generated file is asked nothing.** Its "simplest stand-in today" — _"The CLI is
the only surface; no server exists, so no local-web-auth surface exists"_ — is
**still literally true** after this increment, which is the test that matters.

So: **no trigger's wording moved, nothing left the deferral ledger, and nothing
was added to it.** §7 entry 11 gained a status note recording that a non-CLI
rendering shipped in increment 23, that its mechanism had nothing to attach to
because no server exists, and that the trigger stands unchanged for the day a
socket is opened — which is the same day Studio gains a write path (D-B).

This is deliberately not softened into "fired and deferred". Fired-and-deferred
would mean the mechanism was admitted and the work postponed; nothing was
admitted, because nothing exists to authenticate.

## D-E. One query, two renderings, and the rule that keeps it honest

The claim under test is ADR-0003's: _"Application commands and queries form the
product capability boundary. Studio, CLI, local HTTP, and MCP adapt to the same
use cases."_ ADR-0003 already named the shape — _"The inspection contract
includes a Studio Run Inspector, `continuity inspect run <run-id> --format json`,
and read-only MCP resources or tools over the same structured explanation."_ This
increment builds the first half of a sentence written in Stage 0.

**What shipped:**

- **one new application query**, `buildStudioSnapshot`, beside the existing ones
  in `packages/core/src/application/queries.ts`. It is a **pure function of the
  existing query results** — `listSignals`, `listCases`, `listRuns`,
  `inspectSignal`, `inspectCase`, `explainRun`, and the accepted Profile — and it
  reads nothing else. It opens no file, spawns no child, and reaches no network.
  A unit test asserts that its only inputs are those results;
- **a typed snapshot DTO**, declared in `packages/contracts` beside the runtime
  contracts. It is **not** a new public JSON Schema and **not** a versioned
  contract: its parts are records that already have canonical schemas, and the
  envelope around them has exactly one consumer, which ships in the same binary.
  **The trigger, recorded:** if a second consumer ever appears, that is when it
  earns a schema;
- **`continuity studio --format json`** prints the snapshot and writes no file.
  This is what makes "one payload, two renderings" checkable rather than claimed;
- **no domain logic in the browser.** `apps/studio/src/**` imports nothing from
  `@continuity/core`, `@continuity/storage`, `@continuity/runtime` or
  `@continuity/project`; it consumes the snapshot type and renders it. Guard 15
  makes this a fact about the code (D-L). This is the structural answer to
  ADR-0003's own stated risk — _"Equivalent surfaces must not evolve into
  independent implementations of the Case lifecycle"_ — and it is what makes the
  fixture Studio's retirement permanent rather than a tidy-up.

**Sanitization is inherited, not re-implemented.** The run explanation already
replaces the project root with `<project>`, bounds output, excludes raw prompts
and model reasoning, and carries redaction counts. Because the snapshot is a pure
function of query results, every one of those properties holds for it by
construction — and it is asserted rather than assumed: no absolute machine path
and no credential value appears in the snapshot or in the rendered page.

## D-F. The command: `continuity studio`

**One new CLI verb, and it is the only one this increment adds.**

```
continuity studio [--out <path>] [--format json]
```

- **default output path:** `.continuity/diagnostics/studio.html`. It is inside
  `.continuity/`, as ADR-0030 D-G requires of every file the product writes; the
  frozen `.gitignore` template already ignores `diagnostics/`, so **no
  `.gitignore` byte changes and nothing new appears in any consumer's
  `git status`**. `diagnostics/` is the product's existing word for local,
  rebuildable, non-authoritative output, which is exactly what a rendering is;
- **`--out <path>`** names any path, including outside the repository — the
  `--diff-out` precedent from increment 17. A path that is an existing directory
  is a usage error;
- **the write is atomic**: temp file, rename, in the same spirit as C6a. A
  half-written page a browser opens is a bad outcome for a product whose subject
  is honest records;
- **it is a read command.** It takes no writer lock and no run lock, sweeps
  nothing, appends nothing, and **succeeds while a Run executes**;
- **what it prints:** the absolute path, and one sentence saying what the file is
  — a snapshot of the record at this moment, which re-running refreshes. With
  `--format json` it prints the snapshot to stdout and writes no file;
- **refusals:** no `.continuity/` in the project → exit **2**, writes nothing,
  and says what to run first. Any write failure → exit **2**, fail closed,
  nothing partial. **The exit contract (0/1/2/3) is not reopened.**

`continuity studio` was chosen over `continuity inspect project --format html`
because Studio is the product's own name for this surface since Stage 0 and in
§8's glossary mapping, and because a format flag that changes the output _medium_
rather than its encoding is a worse lie than a verb.

**Escaping is a correctness trap, not a detail:** the snapshot JSON is inlined
into a `<script>` element, and a `</script` sequence inside any recorded string
would end it. It is handled deliberately and tested with a recorded string that
contains one.

## D-G. What Studio may show, and what it may never say

The wording guard is binding on a visual surface in a way it has never been
tested. A CLI readout is a paragraph a person reads; a dashboard is a set of
badges, and **a badge is a claim compressed until its qualifications are gone.**
These rules were decided **before any component existed**, they live in one
module so they can be cited and tested, and they are asserted over **rendered
output** rather than over source, because that is where they are facts.

**The organizing principle — three registers.** Every fact on the page belongs to
exactly one, and the page marks which:

- **recorded** — a fact in the ledger: a Decision, a transition, a Check result,
  an accepted digest;
- **observed** — something outside the product said it: an exit code, a worker's
  report, a tracker's title, a provider's response;
- **derived** — computed from those by a query or by this page: a count, a facet,
  "this grant is spent".

This is the visual analogue of intent/act/observed and of the operating
contract's three planes, and it is what stops a page from flattening a
qualification into a colour.

**The twelve rules:**

1. **Two fields stay two.** A Run's execution outcome and verification outcome
   are never merged into one badge, one word, or one colour.
2. **"Verified" names a Check result**, cites the Check definition it evaluated
   and the Proof it read, and never attaches to a Case, a Run, a branch, or a
   change.
3. **The source revision is shown as recorded, and not compared.** §4.5 says
   plainly that no surface computes or prints the "verified at X; current tree
   differs" sentence yet, and Studio does not quietly become the first that does.
4. **A Case that is open with a failed Run is not a failed Case.** The word
   "failed" attaches to the Run and to a named Check, never to the Case.
   `blocked` is a derived attention reason with its cause named.
5. **Execution success is never verification.** An exit code is **observed**,
   rendered in the observed register, and never receives a success colour or a
   checkmark.
6. **A publish step renders three rows, never one** — intent, act, observed. A
   null `observed.remote_ref_sha` reads "the provider did not confirm it", and
   the grant line then reads **standing**.
7. **A pull request is an observed external fact.** The page says Continuity may
   not merge and did not, and that **no human review is recorded**.
8. **A delegated step carries its isolation sentence whole**: _a standalone
   clone; workspace isolation, not a security boundary_. The short form is
   **"standalone clone"**, which is a fact, never "isolated", which is a claim.
9. **An external mutable field is never accepted scope.** A tracker item's
   identity is its immutable node id; its title is **observed**.
10. **Status never depends on colour alone** — every state carries a word — and
    **the page says what it is**: a snapshot, generated at T, from N events,
    which re-running refreshes.
11. **The forbidden claims.** No view may read as "merged", "reviewed",
    "approved", "shipped", "ready", "safe", "automatic", "autonomous", "done", or
    "Continuity verified this change", beyond exactly what the Checks said.
12. **`--actor` is rendered with its qualification** wherever an actor appears: a
    display claim Continuity does not authenticate.

## D-H. The page proposes; the person acts

Because Studio records nothing, the useful thing it can do for a pending judgment
is **show the exact command that would record it** — as selectable text, never a
button, and never under the word "Approve".

Wherever the record shows something awaiting a human — a Case proposal not yet
accepted, a Case accepted but not yet run, a Run recorded interrupted — the page
prints the CLI line that acts on it, verbatim and complete. This is invariant 2
in the surface's own shape: the rendering proposes, the person authorizes, at a
terminal, with the floor exactly where it already is.

**The known trap, from increment 18's finding F5:** a printed command line that
drops one of its inputs is worse than no line at all. The printed line reproduces
**every** input that shaped what it acts on, and consumer scenario **q** executes
one verbatim and asserts it does what the page said.

## D-I. The fixture Studio is retired, and the Stage-0 fixture model with it

**Decided: one Studio.** `apps/studio` became the runtime Studio; the fixture
prototype was retired in the same move, and with it the whole Stage-0 fixture
domain model.

Deleted: `packages/contracts/src/studio-fixture.ts`, `studio-fixture.test.ts`,
`createFixtureRunExplanation` in `packages/contracts/src/run-explanation.ts`, the
Stage-0 fixture types in `packages/contracts/src/types.ts`, and the root
`@continuity/contracts` entry point's fixture exports. **Nothing but
`apps/studio` imported any of it**, verified before deleting.
`run-explanation.schema.json` **stays**: it is the shared contract the runtime
explanation validates against.

Three reasons, and the third is decisive:

- **R8 §13.1 says exactly this**: _"Its fixture types, local callbacks,
  presentation modes, and simulated transitions currently form a second product
  model."_ It simulated `pause` and `resume`, which the runtime does not have;
- **§16.2's fixture-Studio row** — _"its states do not prove runtime migration…
  cut over after canonical API queries"_ — is disposed of by this move;
- **the test-input rule (D-M) forbids its use.** No Studio test input may be
  hand-authored. A fixture that cannot be a test input and cannot be a product is
  a screenshot.

**What survives:** the visual design language — the CSS vocabulary and layout —
carried over where it earns its place in a page that renders real records.
`lucide-react` is **dropped**; the runtime Studio depends on `react` and
`react-dom` only.

## D-J. The four views, and what is deliberately not a view

Each view exists because it answers a question **one person who is also the
operator** actually asks:

1. **Cases** — _what did I accept, and where has it got to?_
2. **Runs** — _what happened, and why is it (or is it not) verified?_
3. **Signals** — _what was observed, and what is an ask rather than a
   permission?_
4. **Project** — _what is accepted, and what is it pinned to?_

**Not a view, and this is the R8 tripwire:** there is **no Attention
destination**. §4.8 permits a derived "needs your judgment" listing and notes it
adds no noun — and that is exactly why it does not need a fifth view: at one
project it is a filter over Cases and Runs, and D-H's printed command lines are
where the judgment surfaces. **Filed with a trigger:** the first time the
operator cannot find what needs judgment from the Cases and Runs views.

There is also **no verbosity selector** — presentation must never change domain
meaning — **no project switcher**, **no search**, and **no settings**.

## D-K. The noun budget and the invariants

**§3 stays at eight nouns plus the Brief. This increment added nothing.** A view
is a query. The snapshot is a **rendering**: written outside the ledger,
disposable, regenerated by re-running the command, never read back by the product
for any purpose, in the same class as `--format json` output and `--diff-out`'s
file. It is not accepted, not committed, not authoritative.

It is a checkable claim, and it checks: no schema, no event type, no record type,
no field on any record, no reason code, no run state, no Check, no executor, and
no exit code. **One CLI verb** was added and it is the only one. **No contract
version moved**: envelope **0.7.0**, procedure-definition **0.4.0**,
run-explanation **0.3.0**, semantic convention **0.3.0**, all four asserted
together in the existing test.

**Invariants: none newly exercised**, and D-A's honest sentence says why.
Invariant 2's line is held structurally — the surface has no commands — and
invariant 3 is the source of every rule in D-G. Invariants 1, 4, 5, 6, 7 and 8
are untouched.

## D-L. The guard surface: fifteen

**A fifteenth guard**, and unlike ADR-0030 D-N's refusal this one is a static
property of source, which is what a static guard is good at.

> **Guard 15 — the Studio bundle carries no domain logic.** No file under
> `apps/studio/src/` imports from `@continuity/core`, `@continuity/storage`,
> `@continuity/runtime` or `@continuity/project`.

It is the structural half of "one application layer, many surfaces", and it is
the thing ADR-0003 names as the risk: equivalent surfaces must not evolve into
independent implementations of the Case lifecycle. A convention cannot hold that;
a guard can.

**What the existing guards already cover, verified rather than assumed:**

- **guard 9** bans `node:http`, `node:https`, `node:net` and `fetch(` under
  `apps/`, with an allowlist covering only `fetch(` in three named outbound
  adapters. It therefore already makes "Studio opens no socket and calls
  nothing" a fact about the code. **Its allowlist did not grow**, and the count
  stays at three;
- **guard 14** already covers `apps/studio` because `apps/` is a scanned root;
- **guard 1 stays at zero exceptions.**

Guards run: **fifteen**, all passing.

## D-M. The proof, and the rule that makes it a proof of the runtime

**The binding rule, stated first because everything else follows from it: no
input to any Studio test is hand-authored.** Every snapshot a Studio test renders
is produced by the runtime — by the real application layer in-process, by the
packed CLI, or from this repository's own ledger. A Playwright test over
hand-authored data proves nothing new, which is §16.2's whole point and this
increment's likeliest way to fail.

1. **Consumer scenario `q`** — _the second reader_ — at the **packed CLI**, in
   its own temporary project, black box, bringing scenarios to **a–q**.
   Scenarios a–p stay **byte-untouched**.
2. **`pnpm test:e2e`, rebuilt.** The fixture replay spec was **replaced** by a
   Playwright suite over a page generated from **this repository's own
   `.continuity/`**. It loads the artifact over `file://` and the config's
   `webServer` is **deleted**: if the page needed a server to test it, it would
   not be self-contained, and that is worth having as a structural check rather
   than a claim.
3. **Component tests** (`vitest` + testing-library, in `apps/studio`) cover the
   renderings this repository's own ledger cannot produce. Their inputs are
   snapshots built by **the real application queries over ledgers the real engine
   produced** in-process.
4. **`pnpm dev`** renders real records too.

**Hermeticity is unchanged: zero external network requests, loopback only** — and
this increment **removes** one loopback server rather than adding any.

## D-N. The demo: scenario S

Demo scenario **S** — _a second reader, and no second writer_ — brings the count
to **nineteen** endings, with A–R byte-untouched but for any sentence this
increment made false.

## D-O. Accessibility: the practice, not the gate programme

WCAG 2.2 AA is the operating contract's standing target and it holds: semantic
HTML, every action keyboard reachable with a visible focus indicator, status
never by colour alone, readable contrast in the theme that ships, tables with
real headers, timestamps in an unambiguous form, no dialogs.

**§7 entry 13 does not fire.** The automated accessibility gate programme, 400%
zoom tests, virtualized logs and the seventeen-kind taxonomy stay deferred; their
trigger is the first assistive-technology user or distribution beyond the first
five, and neither has happened. The E2E's keyboard and colour-independence
assertions are consequences of the **wording rules**, not of the gate programme.

## D-P. The three named candidates, each disposed

1. **The opt-in runner's publish grant and the arc proof's sixth branch**
   (ADR-0029 deviation 7, ADR-0030 D-O). **Cut, and resolved rather than carried
   a third time.** The arc proof is a **rehearsal harness** for the opt-in
   real-consumer runner, and a sixth branch would rehearse an act that requires
   Fabio's explicit request every time and has never been performed. The product
   path is already proven end to end by consumer scenario **o** and by three
   recorded facts plus an `ls-remote` read-back at the packed CLI. **Its trigger
   is now named:** it lands in the increment in which Fabio authorizes the first
   real publish, as that increment's preflight. It stops appearing on candidate
   lists until then.
2. **The ledger size bound** (§4.1, §7 entry 1's replay budget, entry 18's
   trigger). **Cut, with a measurement.** This increment adds a reader that
   replays the ledger once more; it does not change the class of the problem.
   What it adds is the baseline the trigger has lacked — see "The measurement"
   below.
3. **`--actor` as an unauthenticated display claim** (§16.2, §7 entry 11). **It
   lands.** `continuity --help` gains it under `--actor`: a display claim, not an
   identity — Continuity does not authenticate it, and anything that can run this
   command can type any name. The Studio page carries the same qualification
   wherever an actor is shown (rule 12). **§16.2's `--actor` row is disposed
   of**, along with its fixture-Studio row (D-I), leaving `evidence.ts`'s raw
   paths and `projection.ts`'s whole-map copying as the two rows still not
   disposed.

## D-Q. No real act, and Nestfolio untouched

**No real act of any kind**, for the third increment running. Nothing pushed,
tagged, or opened as a pull request or an issue, here or anywhere. `test:live`,
`test:real-consumer` and `poll:real-tracker` were **not run**. No timer was
installed on any machine.

**Nestfolio: no act of any kind.** Read-only evidence, standing at **nine
unpushed commits with a clean tree**, HEAD `f952ac39`.

## D-R. Self-hosting: eleven facts, and this increment's own Case

**Eleven, no twelfth, with the reason said**: Studio renders records; it does not
produce them, and this repository's own records are unchanged by it. A fact
asserting that a rendering names what the ledger contains would be a test of the
product wearing a self-hosting fact's clothes. The count is not a score.

**This repository's increment-23 Case:** a committed proposal
`.continuity/cases/increment-23.case.json` with **eleven** conditions, opened
with `case open --from`, accepted with the human-floor Decision **and without any
grant**, and run on the already-accepted `project.increment-is-complete@1.0.0`
with its bytes and digest untouched. The ADR number derives as increment + 8 →
**31**. **Fact eleven is untouched**: no ledger is converted, no shape frozen,
and the one seam stays the only one.

## D-S. The documents this increment corrects

Core spec §4.8 (retitled for two surfaces, with the no-HTTP-server sentence
**kept and explained**), §4.9, §5's standing-exception list (two rows disposed
of), §6's fourth destination, §7 entries 11 (a status note only), 12 (landed) and
13 (re-examined and standing), §8 and §9; the architecture document and the rest
of `docs/product/`, with `docs/product/review-guide.md` rewritten to describe
reviewing real records; the README's "Review the prototype" section; and the CLI
help text.

## Mechanical deviations from the handoff

Recorded per the operating contract. Each is mechanical; none is a design-level
change.

1. **Checkpoints 2, 3, 4 and 5 landed in two commits rather than four.** The
   page template is produced by building Studio, so the rendering command could
   not be honest until Studio rendered the snapshot; and guard 15 has nothing to
   guard until the bundle exists. The first commit is marked `wip:` and carries
   only the query and `--format json`; the second carries the page, the rebuilt
   Studio, the fixture's retirement, and the guard.
2. **The page is client-rendered from an inlined payload, and the alternative
   was refused by an existing boundary rather than by preference.** Rendering
   Studio's components to static markup inside the CLI would have produced a page
   with no JavaScript at all — attractive, and stronger on this increment's own
   sentence. It would also have required `apps/continuity` to import
   `@continuity/studio`, and the repository's own module-boundary rule says a
   `type:app` project may depend only on contracts, domain and infrastructure.
   Weakening that rule inside a UI increment is the same move D-C refuses for
   guard 9, so the handoff's mechanism stands: `build.mjs` inlines the Vite
   output, and the CLI substitutes the payload.
3. **The template is read from disk beside the bundle rather than embedded in
   it.** `pnpm verify` typechecks and tests before it builds, so a generated
   source module would be missing on a clean tree. The template ships in `dist/`,
   which the published `files` list already carries; assembling the page is a
   pure function of the template and the snapshot, which is what lets the
   escaping traps be tested without a build.
4. **The composer takes two inputs beyond D-E's list**: the ledger's event count
   and the accepted Profile's recorded digest, both read from one `readState`
   call. Rule 10 requires the page to say how many events it read, and no listed
   query result carries either number. Neither reaches past the application
   layer, and the port-surface test covers both.
5. **The Project view lists accepted Procedures but not accepted Briefs.** No
   query result the snapshot is built from carries the accepted-Brief list; a
   Brief appears on the delegated step that used it, which is where the record
   carries it. Adding a read outside D-E's list would have broken the rule that
   makes the snapshot's provenance checkable, so the gap is **stated on the page**
   rather than closed. It is a candidate for `inc24-design.md`.
6. **Demo scenario S narrates a publish the provider confirmed.** D-N asked for
   an unconfirmed push reading as unconfirmed with the grant standing. Producing
   one at the packed CLI would mean a loopback provider that accepts a push and
   then denies the ref, which is a fixture-provider change in service of a
   narration. The three rows are shown as three from a real publish, the demo
   says in words what the third row reads when nothing comes back, and the
   unconfirmed rendering is proven directly by a component test over a snapshot
   the real engine produced.
7. **Two escaping defects were found on this increment's own seam**, both of the
   same shape, and both are pinned by tests. `String.prototype.replace` with a
   **string** replacement treats `$&` as a substitution pattern; minified React is
   full of them, and the first build spliced the matched `<script src=…>` tag back
   into the middle of the inlined bundle. The same class of defect is what the
   `</script` escape guards against in the payload. Both replacements now go
   through a function, and `studio-page.test.ts` pins both.

## Consequences

**What is now true.** This project's record has a second reader. It is one file,
written by the product, opened over `file://`, and it decides nothing. The claim
ADR-0003 made in Stage 0 — that every surface invokes the same application
commands and queries — was untestable while there was one surface, and is now a
property two things enforce: the snapshot is a pure function of the existing
query results, and guard 15 refuses a domain import in the browser bundle.

**What is now false that was true.** The Stage-0 fixture Studio no longer exists,
and neither does the fixture domain model behind it. `packages/contracts`'s root
entry point exports types only. `lucide-react` is gone from the dependency graph.
`pnpm test:e2e` no longer starts a server: the Playwright config has no
`webServer`, and a page that needed one could not be tested at all.

**What did not change.** No noun, event, record, Decision kind, Check, run state,
reason code, executor or exit code. No schema, envelope or contract version:
envelope **0.7.0**, procedure-definition **0.4.0**, run-explanation **0.3.0**,
semantic convention **0.3.0**. The `.gitignore` Continuity writes is byte-
unchanged, and the page's default location is a category it already ignored.
Guard 1 stays at **zero exceptions**; guard 9's allowlist stays at **three**.
Nothing was pushed, tagged, or opened anywhere, and Nestfolio was not touched.

**The costs, carried into §9.** The page is a snapshot rather than a live view; it
is a file on disk readable by anything running as the operator; a rendering can
mislead in ways a paragraph cannot, and the mitigation is a rule set plus tests
over rendered output rather than a boundary; and **a person who will not operate a
CLI still cannot operate Continuity** — entry 12's trigger has two clauses and
this increment fired only the second.

## Measured baselines

> Recorded once, so that §7 entry 18's trigger — "replay time becomes noticeable
> in normal use on real history" — has a number to be compared against rather
> than a feeling (D-P item 2).

Measured on this repository, 2026-07-28, at the packed bundle, three runs each,
warm:

| What                                 | Wall clock | Corpus                                       |
| ------------------------------------ | ---------- | -------------------------------------------- |
| `continuity list runs --format json` | **0.21 s** | 549 events across 459 transition lines       |
| `continuity studio --format json`    | **2.24 s** | the same, plus 22 signals, 23 cases, 22 runs |

The difference is the shape of the query rather than a defect: the snapshot calls
`inspectSignal` once per Signal, `inspectCase` once per Case and `explainRun` once
per Run, and every one of those replays the ledger from scratch — sixty-eight
replays where `list` performs two. That is the honest reading of "the ledger is
replayed once per command" when a command asks sixty-eight questions.

Two things follow, and neither is a change made here. It is **not slow enough to
act on**: 2.2 seconds for a read command a person runs deliberately is inside what
anyone would accept, and building the fix now would be exactly the speculative
work §2 refuses. And it is **the first measurement that could make entry 18's
trigger fire**, because it is the first command whose cost scales with the number
of records rather than with the size of the ledger. The number to watch is this
one, on this corpus, and the artifact for reference is **697 KiB** of page from a
**217 KiB** template.
