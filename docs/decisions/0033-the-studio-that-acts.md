# ADR-0033: The Studio That Acts — A Second Writer, and What It May Not Do

- Status: **Accepted** (2026-07-29; Fabio started increment 26, which is his
  approval of the increment-25 report)
- Date: 2026-07-29
- Scope: increment 25 — **§7 entry 11**, in the minimal form §6's sixth
  destination describes. `continuity studio --serve` binds a loopback socket on
  a random port, serves the page and **one** act, and records the human-floor
  Decision that authorizes a Case. One flag, three routes, one endpoint, one
  existing application command, five independent origin refusals, a **sixteenth**
  boundary guard, guard 9's first and only narrowing, and the wording rules grown
  from twelve to **fourteen**. **No Run from the browser, no publish grant from
  the browser, no artefact acceptance from the browser, no live updates, and no
  external act of any kind.**
- Supersedes nothing. Extends ADR-0032 (the last mile) and marks it **Accepted**.
  Builds the second half of a sentence **ADR-0003** wrote in Stage 0, and answers
  the three problems **ADR-0031 D-B** filed when it refused to build this.

## Why this increment exists

> **Increment 23 gave the record a second reader; this one gives it a second
> writer, and the whole design is about what the second writer may not do.** A
> person can now record the Decision that authorizes a Case from a browser — the
> human floor itself — and the floor did not move: they still name the target,
> still name why, and the act is still the same application command the CLI
> calls. What the browser may **never** do is start a Run, grant a publish,
> accept an artefact, or reach a provider. It records a judgment; it performs no
> work.

**And the limit, said in the same breath as the headline, because it is the
honest half of the same fact:** a person who will not operate a CLI can now give
the judgment Continuity asks them for. They still cannot start the work. A Run is
begun at a terminal, and so is every acceptance of a Procedure, a Brief or a
Profile.

**The invariant statement: invariant 4 is exercised, in a form it has never been
exercised in — a second surface standing at the floor — and invariant 2 is
exercised structurally for the first time on a surface that has commands.**

- **Invariant 4** (a mutating Run requires human confirmation): the Decision that
  authorizes a Run may now be recorded from a browser. **The Run itself may not
  be started from one** (D-F), so the confirmation stays a separate, deliberate
  act performed before the work, exactly where it was.
- **Invariant 2** (observation is not authority): the surface gains one command
  and gains no authority of its own. It cannot invent an act — the only thing it
  can send is the acceptance of a Case the record already shows as awaiting one —
  and a sixteenth guard makes that a property of the code rather than a promise
  (D-J).
- **Invariant 3** is, as in ADR-0031, the source of every wording rule; the two
  new rules (D-K) exist because a **control** is a claim compressed even harder
  than a badge.
- **Invariants 1, 5, 6, 7 and 8 are untouched.**

**Not demonstrated, and said plainly:** Run resume (the discrepancy ADR-0032 D-L
item 3 recorded is carried unchanged, for Fabio to settle), the feedback loop and
its guards (invariant 7, §7 entry 19), rescan, semantic scan suggestions, Context
Packs or Areas, escalation, retry, promotion or learning, MCP, the SQLite read
model, OTLP export, multi-writer concurrency. The grounding Check still verifies
quotation only.

## Decision

The design outcomes D-A through D-R, resolved by the increment-25 design session
and recorded here. Sections are filled in as each checkpoint lands.

### D-C. The transport: a foreground loopback server, and what it is not

**`continuity studio --serve`.** It binds **`127.0.0.1` on a random port** (port
0), serves the page and one act, and **writes no file at all**. It is a
**foreground process**: it starts in a terminal, prints what it is doing to that
terminal, and ends when the person ends it. Nothing detaches, nothing is
installed, nothing survives it.

**No new CLI verb.** `--serve` is a flag on the existing `studio` verb, and it is
not a format flag — it names the act. Three modes, mutually exclusive:

| Mode            | What it does                                    | What it writes |
| --------------- | ----------------------------------------------- | -------------- |
| default         | writes the self-contained page, prints its path | one file       |
| `--format json` | prints the snapshot                             | nothing        |
| `--serve`       | serves the page and one act until you stop it   | **nothing**    |

**Why a server, when ADR-0031 D-C refused one.** D-C's four reasons were re-read
one by one, and three survive unchanged as the _constraints on this design_
rather than as arguments against it. Reason 1 — a loopback port creates a path
that did not exist — stands, and is the whole of D-D. Reason 2 — it keeps §4.8's
sentence true — stands, and is answered in D-N by **replacing** the sentence with
what is true instead. Reason 3 — guard 9 already says so — stands, and is
answered in D-J by narrowing the guard as a headline. Reason 4 — nothing needs
live updates — **still stands**, and is why the write path is a form post (D-G).

**Why not the alternatives:** a **Unix-domain socket** cannot be reached by a
browser at all, so it answers a different question; a **file plus a downloaded
intent file** leaves the person typing a command, which is the thing this
increment exists to remove; a **resident process** is entry 2's machinery half
and is not admitted.

**Three exact routes, and no path from a request ever reaches the filesystem:**
`GET /?k=<token>` (the bootstrap exchange, once), `GET /` (the page, assembled
from a freshly built snapshot), and `POST /decision/case-acceptance` (the one
act). Everything else is 404. There is no static file tree, no path routing, no
directory served, and **no request value is ever joined to a path** — the module
imports neither `node:fs` nor `node:path`, and a unit test asserts that, which is
a stronger statement than any check on a particular traversal.

**No version prefix on the routes.** They have one client, shipping in the same
binary, over a transport that dies with the process. **Trigger:** the same one
the snapshot DTO carries — a second client outside this repository.

**What it prints on its terminal:** the URL to open, one line for each
**recorded** act (what was recorded and its Decision id), and one line for each
**refusal** (what was refused and why). Reads are silent. A refusal is worth a
line precisely because the person is sitting in front of it.

**Refusals before binding:** no `.continuity/` in the project → exit **2**, binds
nothing. **The exit contract (0/1/2/3) is not reopened**, and HTTP status is a
transport mapping, never the contract.

### D-D. The origin story, in words before any code

**The claim this increment makes, and does not exceed:** the machinery below does
not identify a person. **The OS user boundary is still the security model.** What
it does is stop a _web page the operator visits_ from being a confused deputy —
the one path a port creates that a file did not. Anything running as the operator
could already read the ledger, and can still reach the port; nothing here is a
boundary against that, and no document says it is.

**Five independent refusals**, each of which alone would be sufficient against
the attack that matters:

1. **A one-shot bootstrap in the URL.** On start the server mints a high-entropy
   token, **holds it in memory only** — never a file, never an environment
   variable, never an argument — and prints `http://127.0.0.1:<port>/?k=<token>`.
   `GET /?k=…` compares in constant time, sets the session, **invalidates the
   token**, and answers **303 to `/`** so the token leaves the address bar and
   the history entry that remains is spent; `Referrer-Policy: same-origin` keeps
   it out of every referrer that could leave this origin. A wrong or
   already-spent token is a refusal that says to restart the command. There is no
   retry loop and no second token. **The handoff said `no-referrer` and it is
   `same-origin`, for a reason a real browser found on the first try** — see the
   deviations below.
2. **A session cookie the browser will not send cross-site.** `HttpOnly;
SameSite=Strict; Path=/`, an in-memory value, **never written to disk
   anywhere**, dead when the process is. `Secure` is deliberately omitted because
   the origin is `http://127.0.0.1`, and the code says so rather than dropping it
   silently. `SameSite=Strict` is the load-bearing refusal for a form post: a
   cross-site POST carries **no cookie at all** and fails before anything else is
   examined.
3. **An exact `Origin` and an exact `Host`.** `localhost:<port>` is refused, and
   so is every other hostname that resolves to loopback — which is the
   DNS-rebinding refusal, stated as one rule rather than as a special case.
4. **`Sec-Fetch-Site: same-origin`, and absence is a refusal.**
5. **A CSRF token in the page, echoed in a hidden form field**, bound to the
   session and compared in constant time.

**And two absences, which are structural rather than checks:** **no CORS header
is ever emitted**, on any route, in any response — so nothing can read a response
cross-origin and nothing can enumerate the port either — and a **restrictive
Content-Security-Policy** on the served page: `default-src 'none'`, `connect-src
'none'`, `frame-ancestors 'none'`, `form-action 'self'`, `base-uri 'none'`, with
the inline script and style admitted **by their hash**, computed at assembly time
so that page assembly stays a pure function.

**Where each refusal applies, stated precisely rather than left to be
discovered.** The exact `Host` is checked on **every** request. The exact
`Origin`, the `Sec-Fetch-Site` requirement and the CSRF field are checked on the
**act** — because a top-level browser-initiated navigation legitimately carries
no `Origin` and reports `Sec-Fetch-Site: none`, and requiring them on `GET /`
would refuse the bootstrap itself. The caller being defended against is a
cross-site **POST**, and that is where the four meet it.

**One session, because there is one operator** (§2). A second browser needs a
restart, and the refusal says so. **The session's lifetime is the process's, and
the process's is the terminal's:** no idle timeout, no expiry, no renewal — the
operator can see the process, and "the thing that authorizes is the thing you can
see" is the rule the rest of the product already uses.

**The residual, stated plainly and carried into §9:** a browser extension, or any
other process running as the operator, has the cookie and can read the page. That
is not a new exposure — it is the exposure §9 has always named — but it is now
reachable through one more door.

### D-J. The guard surface: guard 9's exact change, and a sixteenth guard

**Guard 9 changed, narrowly, for the first time since it was written**, and the
guard now prints its counts as part of its own description:

| Needle        | Before                     | After                                             |
| ------------- | -------------------------- | ------------------------------------------------- |
| `node:http`   | banned, allowlist **zero** | banned, allowlist **one**: the served module      |
| `node:https`  | banned, allowlist **zero** | **unchanged — zero**                              |
| `node:net`    | banned, allowlist **zero** | **unchanged — zero**                              |
| `fetch(`      | allowlist **three**        | **unchanged — three**, all outbound live adapters |
| `apps/studio` | everything banned          | **unchanged — everything banned, allowlist zero** |

The one permitted file is `apps/continuity/src/studio-server.ts` — the
composition root's own surface, never `packages/`, so **no library gains the
ability to open a socket**. The bundle's allowlist being zero is now **asserted**
rather than true by accident: the guard fails if any allowlist entry on any
needle is under `apps/studio/`.

**Guard 16 — the served surface reaches nothing that runs, publishes, or accepts
an artefact**, modelled on guard 13, with two clauses: the module's named imports
from `@continuity/core` are a subset of an allowlist (and from `@continuity/
storage`, `@continuity/runtime` and `@continuity/project` the allowlist is
**empty**), and the module **never names a permission to publish** — the needles
are assembled from fragments so the guard file does not match itself.

Both clauses were proven to bite before being trusted. Adding `startRunCommand`
to the module's imports and a single fragment-assembled constant produced:

```text
  ✗ the served surface reaches nothing that runs, publishes, or accepts an artefact
      apps/continuity/src/studio-server.ts imports startRunCommand from @continuity/core
      apps/continuity/src/studio-server.ts names a permission to publish
```

**Guards go to sixteen.** Guard 1 stays at **zero exceptions**, guard 14 is
untouched, and guard 15 is untouched — its claim is _strengthened_ by D-G rather
than weakened, because the bundle still calls nothing.

### The red, recorded verbatim

The server module was written **without any of its refusals** first — three
routes, the page, and the act — and the tests were run against it. That version
is what anyone would write first, and what it got wrong is the whole increment:

```text
 ❯ apps/continuity/src/studio-server.test.ts (28 tests | 15 failed)
     ✓ serves the page from a freshly built snapshot, and the record proposes the one act
     ✓ carries the served mode in the transport document, and never the CSRF token in the snapshot
     ✓ has exactly three routes, and everything else is 404
     ✓ joins no request value to a path: a traversal is an address, and there is nothing there
     ✓ imports no filesystem or path module at all, which is why the check above cannot regress
     × answers a browser that never exchanged the bootstrap link with a page carrying no record
     ✓ emits no CORS header on any response, so nothing can read one cross-origin
     ✓ exchanges the token for a session, redirects to /, and leaves the token out of the address bar
     × spends the token: the same link a second time is refused and says to restart the command
     × refuses a wrong token without setting anything
     ✓ compares in constant time, and a length mismatch is answered without a byte comparison
     ✓ records the Decision through the same application command the CLI calls, and redirects
     ✓ grants no permission to publish, because the endpoint has no parameter that could
     ✓ records the actor the command was started with, never one a request named
     ✓ accepts only the three fields the one form posts
     × 1. refuses a request carrying no session cookie
     × 1b. refuses a session cookie that is not this session
     × 2. refuses a foreign Origin
     × 3. refuses every Host but the exact one it bound, localhost included
     × 4. refuses a missing Sec-Fetch-Site, and every value but same-origin
     × 5. refuses a missing or wrong CSRF field
     × refuses a body asking for a permission this endpoint does not have, and says why
     × refuses any unknown field, not only that one
     × refuses a repeated field rather than choosing one of the two values
     × refuses a content type that is not the native form post
     × refuses an invalid reason code through the application command, and does not bypass it
     ✓ refuses an unknown Case, and the page still renders the record
     × re-derives the act from a freshly replayed ledger, so a Case already accepted is refused
```

**Thirteen green, fifteen red, and every red one is a refusal.** The naive server
served the record correctly, recorded the Decision through the right application
command, granted no permission it does not have, and emitted no CORS header —
and it would have taken that act from any page on the internet that knew the
port. That is the honest shape of this increment: the capability is small and the
refusals are the work.

Two of the fifteen are worth naming separately, because they are not transport
refusals at all. **"refuses an invalid reason code"** is the product's own
validator being reached rather than bypassed. **"re-derives the act from a freshly
replayed ledger"** is D-E's structural bound: the naive version happily accepted
an already-accepted Case a second time, which would have _superseded_ a recorded
Decision from a browser — an act D-F cuts.

After the refusals landed: **33 of 33 green.**

### D-E. The headline: what replaces typing the Case id

**The floor did not move, and this is the sentence the increment is judged on:**

> A person still names the target and still names why. What changed is the input
> device, not the act. Nothing is "approved"; a Decision is recorded, and the
> record says who, when, and why — exactly as it did before.

The terminal act is `continuity case accept <case-id> --reason <code>`. Its three
parts are preserved, each in a stronger form than a button and each checkable:

1. **The target is shown, not typed — and the page shows more of it than a
   terminal does.** The Case's id, its title, its intended outcome, and **every
   completion condition with the Checks that decide it** are on the screen, in
   the same view, when the choice is made — the disclosure that holds them is
   rendered **open** where a control exists, because a collapsed disclosure is
   not on the screen. Typing an id proves a person can copy an id; reading the
   conditions is what "reviewed" was always supposed to mean. The id is
   reproduced verbatim beside the control.
2. **The reason is chosen deliberately, with no default and no pre-selection.**
   All four codes are offered with their meaning in words — carried in the
   payload, beside every other sentence the page shows, so a component cannot
   invent them — none is selected, and **the control that records does not exist
   until one is chosen.** The server refuses a missing or invalid code
   independently, through `assertDecisionReasonCode`, and that path is not
   bypassed.
3. **The control names the act it performs, never the judgment it represents.**
   It reads _"Record this Decision"_. This is wording rule 13, asserted over
   rendered output in a component test, in the browser, and at the packed CLI.

**And one structural bound that is worth more than all three:** the browser can
only send an act **the record itself already proposed**. The write surface is the
set of complete `StudioNextCommand` lines the snapshot already computes whose
`act` is `case-acceptance` — which today is exactly one. The page cannot invent an
act, because it can only echo one a query derived; and the server does not take
the page's word for it, because it **re-derives the same fact from a freshly
replayed ledger** before recording anything. A line marked `complete: false` gets
no control at all, ever.

### D-F. What the browser may record, and what it may never record

**May record — exactly one act:** `case accept <case-id> --reason <code>`,
**without a publish grant, ever.** It is invariant 4's floor, it is instantaneous,
it is a pure ledger append, and it is the one act whose whole substance is a human
judgment.

**May never record:** a **publish grant** — not a parameter of the endpoint, not a
field in the body, and not a word in the server module, with a guard asserting the
last of those; a **Run start**; the acceptance of a **Procedure, Brief or
Profile**; a **Signal**; and anything at all that reaches a provider.

**Where a cut act is still awaiting a person, the page keeps printing the line to
type and says why it is not a control** (rule 14): _this surface records a
judgment; it does not perform work, and it does not authorise an effect outside
this machine._

### D-G. The write path is a native form post

**The act is submitted by a native HTML form, and the browser bundle gains no
`fetch`, no `XMLHttpRequest`, no `EventSource`, and no socket of any kind.** The
form posts, the server answers **303 to `/`**, and the browser navigates —
Post/Redirect/Get, which is also the entire refresh story.

Three things follow: **guard 9's claim about the bundle survives untouched** and
its allowlist stays at zero; **there are still no live updates**, because the page
never fetches anything; and **the receipt is the record, not a message** — after
the redirect the page is built from a fresh snapshot and the Case shows accepted,
with its Decision id. There is no flash message, no toast, and no ephemeral client
state. The only client state on the page is which reason a person has selected,
which exists so the control can be absent until they have chosen one.

**A refused act does not redirect.** Where the record refused it, the server
answers the page (200) carrying the product's own sentence, beside the Case it
refused, with focus reachable and the field's error associated with it. Where the
**caller** was refused — no session, a foreign `Origin`, a bad `Host`, a missing
`Sec-Fetch-Site`, a wrong CSRF field — the answer is a page with **no record on
it** at all (403), because a caller this surface does not recognise is not owed a
reading of the ledger. A malformed body is 400. HTTP status is a transport mapping
throughout and never the exit contract.

### D-H. One endpoint, one application command, and the locks

**`POST /decision/case-acceptance`**, body `{csrf_token, case_id, reason_code}`,
`application/x-www-form-urlencoded`, and **nothing else is accepted** — the fields
are an **allowlist, not a list of things to ignore**, so an unknown field is a
refusal naming it rather than an ignored value.

It calls **`acceptCaseCommand(ports, envelope, { caseId, reasonCode })`** — the
same application command `continuity case accept` calls, in the same package, with
the publish parameter **absent** rather than false. There is no new application
command, no new query, and no domain logic in the server.

**The same-handler claim is proven behaviourally rather than asserted.** Given the
same project, Case, reason, actor, idempotency key and clock, the transition the
CLI appends and the transition the served endpoint appends are **byte-identical** —
Decision id, scope, summary, trace and sequence number included. That is R7
§12.10's first acceptance gate in the only form this product needs it.

**Locks and concurrency, unchanged:** the server holds no lock while idle and takes
the writer lock only for the one transition; it **never takes the run lock and
never starts a Run**, which guard 16 makes structural; an acceptance succeeds while
a Run executes; losing the writer-lock race is exit 3's case and nothing is
recorded; and **each request opens its own application session with its own
idempotency key**, because the id generator is seeded from that key and a shared
composition would mint one Decision id for every act.

### D-I. `--actor` on a surface that acts

**The browser cannot name an actor.** There is no actor field on the form, in the
body, or in any header the server reads — and a body that carries one is refused by
the allowlist above, by name. The Decision records whatever `continuity studio
--serve [--actor <name>]` was started with, which is **strictly narrower than the
CLI**, where anything that can run the command can type any name.

**And it is not more authenticated for being narrower.** The served page states the
actor beside the control together with rule 12's qualification, because a page that
can act is exactly where a reader might otherwise infer an identity. §16.2's
`--actor` row stays disposed of; nothing here reopens it.

### D-K. The wording rules: amended, and grown to fourteen

Rule 10 is **amended** — the page says **which mode** it is, and the served page
states that the only thing that produces a newer one is a navigation the person
caused. Two rules are **added**: **rule 13**, a control names the act it records
and never the judgment it represents, with the reason chosen with no default and
the target's conditions on the screen; and **rule 14**, an act this surface cannot
perform is printed rather than offered, with the reason on the page.

**Rule 7 was corrected rather than left standing.** It ended _"because it has no
controls at all"_, which stopped being true. It now says what is true instead: the
one control the page has records a Decision, and merging, closing, commenting,
labelling and deleting are **absent from the product** rather than merely
unoffered — which is the stronger claim and the one guard 14 actually holds.

Twelve became **fourteen**, and the count moving is a budget item.

### D-L. The Attention listing, re-examined at exactly the convenient moment

ADR-0031 D-J filed it with the trigger _"the first time the operator cannot find
what needs judgment from the Cases and Runs views"_, and ADR-0032 D-P noted that a
Studio that acts is the first increment in which it could earn itself. It was
re-examined here and **the destination is cut again**: at one project it is still a
filter over two views, and making it a destination is the first step of the
catalog's information architecture. §8's deletion of the seventeen-kind taxonomy
**stands**.

**What is earned is one derived fact rather than a view:** the masthead states
**how many things await a person**, computed from the same `StudioNextCommand`
derivation the views already use. A surface that can act must not hide what it can
act on. No new view, no filter UI, no taxonomy, no noun. The trigger is unchanged
and stays filed.

### D-M. Entry 12's first clause: what closes, and what does not

**It does not close, and the report says so in the same breath as the headline:**

> A person who will not operate a CLI can now give the judgment Continuity asks
> them for. They still cannot start the work: a Run is begun at a terminal, and so
> is every acceptance of a Procedure, a Brief or a Profile.

Entry 12's row carries that status, precisely worded, and says **half a door**
rather than "largely satisfied". Entry 11's row gains **landed, in its minimal
form**, with what landed and what kept its own trigger — and **no trigger's wording
is rewritten**.

### D-N. The sentences that stop being true

Two documented sentences became false, and each is **replaced with what is true
instead**, never deleted.

**1. §4.8** — _"There is no HTTP server, so there is no local-web-auth problem to
solve — the OS user boundary is the security model, stated plainly."_ Replaced with
the substance of D-C and D-D, including the sentence that survives all of it: **the
OS user boundary is still the security model**. The section's title changed too —
"one that acts, one that reads" is now **"two, and both act — at different
altitudes"**.

**2. §4.2** — _"Continuity is a CLI process that starts, does one thing, appends
facts, and exits."_ Replaced with what is true and what survives: **one command now
outlives its own act**, and nothing detaches, no step executes while the writer
lock is held, every mutation is still one short transition, and the process is in
the foreground of a terminal a person can see.

**Also corrected:** §4.9 (the one-application-layer claim is now tested by a
surface that **writes**, and the byte-identical-transition test is what makes it a
fact); §6's Studio header note, which gains the **fifth destination**; §8's glossary
line for Studio; §9, which gains four trades — the port, the honest bound that a
session is not an identity, a control being a claim compressed harder than a badge,
and D-M's limit; §7's preamble and entries **11, 12, 13 and 18**; §5's §16.2 re-read
(below); the architecture document's status note, which now reads the shipped
socket against the target topology line by line; `docs/product/vision.md`;
`docs/product/review-guide.md`, rewritten around what the served page can and
cannot record; the README, which gains a "Record one judgment from that page"
section; `docs/engineering/development-loop.md`'s build order and fired-trigger
table; and the CLI help.

**§16.2 re-read, because this increment adds the product's first _input surface_.**

- **`packages/storage/src/evidence.ts` and project paths.** **Stands, and the new
  surface does not touch it.** No request value is ever joined to a path: three
  exact routes, no static file tree, no path routing, no directory served — and the
  served module imports **neither `node:fs` nor `node:path`**, which is a stronger
  statement than any check on a particular traversal because it cannot regress by
  accident. A unit test asserts both. The row keeps entry 1's trigger.
- **`packages/core/src/projection.ts`.** **Stands, and gains a third measurement**
  (D-R). A served page load is an **ordinary-loop interaction**, so it inherits
  entry 18's five-second threshold rather than earning one of its own.

### D-O. The budgets

**§3 stays at eight nouns plus the Brief.** No new event, record, Decision kind,
Check, run state, reason code, executor, or exit code. **No new CLI verb** —
`--serve` is a flag. **No new application command and no new application query.**

**No contract version moves:** envelope **0.7.0**, procedure-definition **0.4.0**,
run-explanation **0.3.0**, semantic convention **0.3.0**, all four asserted together
in the existing test.

**The snapshot DTO gained three fields** — `awaiting_count` and `awaiting_note` on
the header, `decision_reasons` beside them, and `act` plus `printed_only_note` on
`StudioNextCommand` — and that is **not a schema move**: it is a typed DTO with one
consumer shipping in the same binary, exactly as ADR-0032 D-I established.

**The CSRF token is not in the snapshot, and neither is the surface mode.** Both
travel in a **second inlined element**, `#continuity-surface`, which is transport
rather than record. That is a deviation from the handoff's suggestion and a better
one: it keeps the CSRF value out of any payload `--format json` prints, and it
leaves the **snapshot byte-identical in both modes**, so "one payload, two
renderings" stays literally true now that one of the renderings can act.

**Guards: sixteen. Wording rules: fourteen. Consumer scenarios: a–r. Demo endings:
twenty. Self-hosting facts: eleven.**

### D-P. The proof set

**The binding rule from ADR-0031 D-M is unchanged: no input to any Studio test is
hand-authored.** Every snapshot a test renders is produced by the runtime. What is
synthetic is the page shell and, in the component tests, the transport document —
neither of which is a record.

1. **Consumer scenario `r` — _the second writer_ — at the packed CLI**, in its own
   temporary project, black box, bringing scenarios to **a–r** and the suite from
   483 to **556** assertions. Scenarios **a–q are byte-untouched**: the diff is 415
   insertions and **zero deletions**. Every refusal is the accepted request minus
   exactly one thing, and each asserts twice — the response refused, and the ledger
   did not move by a byte. It covers the eleven refusals D-P listed, plus two that
   come from the record rather than the transport, plus the absence of any CORS
   header on every response it makes.
2. **`pnpm test:e2e`, in two suites, nine tests.** The file-mode spec is unchanged
   and **the Playwright config still has no `webServer`** — that absence is the
   proof that the file is self-contained. The served-mode spec **starts the real
   server itself, per test, against a temporary project the runtime produced**,
   never against this repository's own `.continuity/`.
3. **Component tests** over snapshots the real engine produced: the reason group
   with no default, the control's absence until a reason is chosen, the control's
   label against the forbidden-label list, rules 13 and 14 over rendered output, the
   file-mode page having **no form at all**, and a recorded Case title carrying both
   `</script>` and `$&` rendering as text.
4. **Unit tests on the server** — 37 of them: constant-time comparison, the one-shot
   bootstrap, each refusal in isolation, exactly three routes, no filesystem or path
   import, no CORS header, the CSP's shape and purity, and the byte-identical
   transition of D-H.
5. **Demo scenario `T` — _the second writer_ — bringing endings to twenty.** A–R are
   byte-untouched; **S changed exactly where this increment made it false** and
   nowhere else.

**Hermeticity is unchanged: `pnpm verify` makes zero external network requests —
loopback only.** Increment 23 removed a loopback server; this one adds a different
one, and it is **the product's own rather than a fixture's**.

**§7 entry 13 was re-examined because the surface gains a form, and it stands.** The
practice now covers one: a labelled fieldset, a radio group with no default, an
accessible name on the control that names the act, an error associated with its
field and announced, focus reachable after a refusal, no dialog and no modal. The
end-to-end suite chooses the reason with the keyboard. The trigger has not fired.

### D-Q. Self-hosting: eleven facts, and the first Decision this repository recorded from a browser

**Eleven, no twelfth, with the reason said**: a second transport for the same
queries produces no new fact about this repository's own records, and a fact
asserting that a page rendered a control would be a test of the product wearing a
self-hosting fact's clothes. **Fact eleven is untouched**: no ledger was
converted, no shape frozen, and the one seam stays the only one. The count is not
a score: 13, 15, 17, 18, 19, 20, 21, 22, 23, 24 and now 25 declined one; 14 earned
one; 16 re-shaped one; 21 sharpened one.

**This repository's increment-25 Case**: committed proposal
`.continuity/cases/increment-25.case.json` with **eleven** conditions, opened with
`case open --from` from Signal `sig-a7c0e939e089` as `case-22003a7b3ff7`.

**And its acceptance was performed from the served page, by hand — this
increment's one real act, done deliberately, once, after the whole chain was
green.** Recorded verbatim:

- **the server**: `continuity studio --serve --actor human:fabio`, against this
  repository, bound at `127.0.0.1:58704`, printing one link carrying a 64-hex
  one-time key. Its banner stated the one act it could record, the acts it could
  not, and that **2 things await a person** in this record;
- **the browser**: a real Chrome tab, opening the printed link once. The bootstrap
  answered **303** and the address bar was left at `http://127.0.0.1:58704/` — the
  key was spent and gone from the URL;
- **the page**: rendered from a freshly built snapshot at **611 recorded
  transitions**, with the Case's eleven completion conditions **open on the
  screen** above the control and the Case id reproduced verbatim beside it. **No
  control existed**: the page read _"Choose a reason above. Until you do there is
  no control here, because recording a Decision without naming why is not
  something this product does."_;
- **the choice**: `outcome-agreed`, clicked deliberately — the same reason code
  every increment's own Case has used since increment 19 — after which the control
  appeared reading exactly **"Record this Decision"**;
- **the act**: one click. The request carried the **session cookie** the bootstrap
  set and the **CSRF field** the page held, and it was answered **303 to `/`**;
- **what it recorded**: Decision **`dec-972534bf1421`**, kind `case-acceptance`,
  status `approved`, target `case-22003a7b3ff7`, basis `human-review@1.0.0`,
  **`scope: ["case:case-22003a7b3ff7"]`**, actor and requested_by
  **`human:fabio`**, reason `outcome-agreed`, at `2026-07-29T11:24:21.775Z`,
  followed by `case.accepted`. **Two events, 1,207 bytes, and the committed prefix
  untouched.** **`publish_grant` reads null — there is no scope entry but the
  Case, because this repository publishes nothing and because the browser could
  not have granted one if it tried;**
- **what the terminal said**, one line, on the operator's own console:

  ```text
  Recorded Decision dec-972534bf1421 — Case case-22003a7b3ff7 accepted, reason
  outcome-agreed, actor human:fabio. No effect outside this machine was
  authorised, and none can be from here.
  ```

- **the receipt was the record, not a message**: after the redirect the masthead
  read **613 recorded transitions**, the Case read `acceptance: accepted`,
  `lifecycle: open`, and its Decisions count had gone from 0 to 1;
- **and rule 14 was the next thing on the screen**: the Run start rendered as a
  printed template — `continuity run start --case case-22003a7b3ff7 --procedure
<id@version>` — carrying both notes, with no control anywhere near it;
- **the shutdown**: `SIGINT`, exit **0**, _"Stopped serving. Nothing was written,
  and nothing is listening."_ `git status --short` showed exactly one modified
  file, `.continuity/ledger/events.jsonl` — **the served surface wrote no file at
  all.**

**Then the Run was started at a terminal, which is this increment's own honest
limit demonstrated on its own record.** `run-ff4f356bb3b6`, exit **0**, **eleven of
eleven declared Checks passed with Proof**, and the Case is complete. A person
gave the judgment from a browser; a person started the work at a terminal. That is
half a door, and the record now says so in its own events.

**The ADR number derives as increment + 8 → 33.** No constant in
`tools/self-host/` changed.

### D-R. The measurement, entry 18, and what is carried forward

**Three points now exist rather than two.** Measured on this repository at the
packed bundle, three runs each, warm, on 2026-07-29:

| What                                 | Increment 23 (549) | Increment 24 (579) | Increment 25 (609) |
| ------------------------------------ | ------------------ | ------------------ | ------------------ |
| `continuity list runs --format json` | **0.21 s**         | **0.21 s**         | **0.24 s**         |
| `continuity studio --format json`    | **2.24 s**         | **2.47 s**         | **2.72 s**         |
| a served `GET /`                     | —                  | —                  | **2.39 s**         |

Increment 25's corpus: **609 events across 492 transition lines**, 24 Signals, 25
Cases, 24 Runs — seventy-three replays where `list` performs two. The served page
is **760 KiB** from a **223 KiB** template.

**The reading, and one thing in it is not what the shape predicted.** `list` and
`studio` both moved by the amount the ADR-0031 slope predicts: the cost scales
with the **number of records** rather than with the size of the ledger, because
each record buys a whole replay. The new number is the interesting one — **a served
`GET /` is measurably _faster_ than `continuity studio --format json` on the same
corpus**, by about a third of a second, and the reason is mundane and worth saying
rather than smoothing: the CLI pays Node's own start-up on every invocation and a
warm server does not. It is the same replay, one process start cheaper.

**Entry 18's row gains one clause and no new number.** A served page load is an
**ordinary-loop interaction**, so it inherits the **five-second** threshold already
recorded rather than inventing one — which matters more than it did before,
because a person clicking around a served page pays the snapshot's cost **per
navigation** where a file paid it once. At 2.39 s that is inside what anyone
accepts for a page they navigated to deliberately, and **the trigger has not
fired**: neither five seconds for the ordinary loop nor ten for `studio`.

**The horizon, stated as a horizon rather than a feeling.** Extrapolating the same
slope, a served page load reaches five seconds somewhere around fifty Runs on a
comparable history — nearer than `studio`'s ten-second line, and still several
increments away. **The number to watch is now the served one.**

### What is carried forward, each with its trigger

- **the acts this increment cut** — starting a Run from the browser (trigger: the
  increment in which a resident process exists); granting a permission to publish
  from one (trigger: entry 11's authentication story gaining a factor the OS user
  boundary does not already provide); accepting a Procedure, a Brief or a Profile
  from one (trigger: the first operator who must accept an artefact without a
  terminal); recording a Signal from one (cut structurally — the page would be
  constructing a domain payload, which is what guard 15 exists to refuse);
- **entry 11's machinery half** — a versioned OpenAPI application API, a
  server-derived principal record, MCP surfaces of any kind, run-scoped MCP,
  capability envelopes — trigger unchanged;
- **the Attention listing as a destination** (D-L), re-examined and cut again,
  trigger unchanged;
- **the snapshot DTO's schema trigger** — **decided and recorded: the local server
  is not a second consumer.** It is the same consumer over a different transport,
  shipping in the same binary. The trigger (a second consumer outside this
  repository) stands **unfired**, and it is the same trigger the three routes carry
  for earning a version prefix;
- **the ledger replay baseline and entry 18** (D-R), now with three measurements
  and a sharper horizon;
- **the two §16.2 rows**, both re-read here (D-N), both still standing;
- **the pull-request filter on the real path** (ADR-0032), trigger unchanged: a
  poll of a container holding an open pull request at the moment of reading;
- **the feedback loop** (§7 entry 19), trigger unchanged;
- **Run resume** (ADR-0032 D-L item 3) — **no longer carried, because it was
  settled after the report.** See "After the report" below. It is not a deferral
  and never was: it is an implementation gap against a durable invariant, and it
  is increment 26's destination.

## Mechanical deviations from the handoff

Recorded per the operating contract. Each is mechanical; none is a design-level
change.

1. **`Referrer-Policy` is `same-origin`, not `no-referrer`.** D-D asked for
   `no-referrer` so the bootstrap token could not leak into a referrer. A real
   browser refused the increment's own act on the first try, and the reason is in
   the Fetch standard: the `Origin` header of a **non-CORS** request is derived
   from the referrer policy, and under `no-referrer` it is serialized as `null` —
   so this page's own form post arrived with `Origin: null` and the exact-`Origin`
   refusal fired on the one request it exists to admit. `same-origin` keeps the
   token out of every referrer that could **leave** this origin, which is the
   property the design wanted, and keeps the real `Origin` on a request this page
   made, which is the property the refusal needs. Nothing on the page can reach
   another origin in any case: `default-src 'none'` and `connect-src 'none'` see
   to that. **Found by the served-mode end-to-end suite, not by a unit test**,
   which is exactly why D-P asked for a real browser.
2. **The surface mode and the CSRF token travel in their own inlined element**,
   `#continuity-surface`, rather than as fields on the snapshot — which D-O
   permitted but did not require. Two reasons, and the second is worth more: the
   CSRF value can never reach a payload `--format json` prints, and the **snapshot
   stays byte-identical in both modes**, so "one payload, two renderings" is still
   literally true now that one of the renderings can act. The **derived
   awaiting-count and the `act` field are in the snapshot**, where D-O put them,
   because they are facts about the record rather than about the transport.
3. **The served module's import allowlist gained `assertDecisionReasonCode`**,
   beyond D-J's list of "`acceptCaseCommand`, `buildStudioSnapshot`, the error
   types, and the read queries". The server calls the product's own validator
   before the application command so that it can **associate the error with the
   field that carried it** — an accessibility requirement of D-P item 5 — and the
   application command calls it again as its first act, so the path is not
   bypassed. Inferring the field from a message substring was the alternative, and
   it is the kind of parse this repository refuses elsewhere.
4. **The stylesheet became a CSS file the document carries**, replacing the
   string a script injected. A hash-based `style-src` cannot admit a `<style>`
   element created at runtime, because there is nothing to hash at assembly time.
   Vite emits one asset, the build inlines it into the template as a single
   `<style>`, and the page is now styled **before any script runs** — on both
   surfaces. Found by driving the real server by hand before the E2E existed.
5. **Checkpoints 2 and 3 landed in one commit**, marked `wip:`. A server module
   that exists makes guard 9 red until guard 9 is changed, so committing between
   them would have left the branch red — which the loop forbids.
6. **A second acceptance from the browser is refused rather than superseding.**
   D-H noted that "the application command's existing behaviour covers a repeat".
   It would not have: each request mints a fresh idempotency key, so a second post
   would mint a **new** Decision id and **supersede** the first — which is how a
   grant is withdrawn, and an act D-F cuts. D-E's re-derivation bound is stricter
   and governs: a Case already accepted is not awaiting an acceptance, so the
   request is refused with the product's own sentence and nothing is recorded.
   **The naive server did supersede**, and that is one of the fifteen reds.
7. **The socket round trip is proven at the packed CLI and in a browser, not in a
   unit test beside the module.** Guard 9's outbound-call allowlist is three named
   live adapters and D-A forbids a fourth, so a test under `apps/` may not make
   the request. Consumer scenario `r` and the served-mode E2E own it; the unit
   tests assert what needs no request — where it binds, what it prints, and that
   it writes nothing.
8. **Wording rule 7 was edited**, which no increment had done before. It ended
   _"because it has no controls at all"_, and that stopped being true. Rules are
   corrected the same way documents are: replaced with what is true instead, never
   deleted. It now says the acts it names are **absent from the product** rather
   than merely unoffered, which is the stronger claim and the one guard 14 holds.

## Consequences

**What is now true that was not.** This project's record has a **second writer**.
On 2026-07-29 a person opened a one-time link, read a Case's eleven completion
conditions on the screen, chose a reason from four with none pre-selected, and
pressed a control reading "Record this Decision" — and Decision
`dec-972534bf1421` entered this repository's own ledger, through the same
application command `continuity case accept` calls, from a browser. **Invariant
4's floor now has two surfaces standing at it, and the floor did not move.**

**What is now true about the boundary.** Guard 9 has narrowed for the first time
since it was written: `node:http` has an allowlist of exactly one file, under
`apps/continuity/src/`, and `node:https`, `node:net` and the outbound-call
allowlist are unchanged. A **sixteenth** guard holds the served surface's own
boundary in two clauses, both shown biting before being trusted. Guard 15's claim
about the browser bundle is **stronger** than it was, not weaker: the write path
is a native form post, so the bundle still calls nothing.

**What did not change.** No noun, event, record, Decision kind, Check, run state,
reason code, executor, exit code or CLI verb. No new application command and no
new application query. No schema, envelope or contract version: envelope
**0.7.0**, procedure-definition **0.4.0**, run-explanation **0.3.0**, semantic
convention **0.3.0**. Guard 1 stays at **zero exceptions**; guards 14 and 15 are
untouched. The `.gitignore` Continuity writes is byte-unchanged, and served mode
writes no file at all. Consumer scenarios **a–q** and demo scenarios **A–R** are
byte-untouched. **Nothing was pushed, tagged, opened or created anywhere**, and
**Nestfolio was not touched**: it stands exactly where increment 24 left it,
HEAD `b369a4b3`, working tree clean, one unpushed local commit.

**What this increment specifically does not prove.**

- **A session is not an identity.** The machinery stops a web page the operator
  visits from being a confused deputy, and nothing more. Anything already running
  as the operator has the cookie, can read the page, and could always read the
  ledger. **The OS user boundary is still the security model**, and no document
  here says otherwise.
- **A person who will not operate a CLI still cannot operate Continuity.** They
  can give the judgment; they cannot start the work. §7 entry 12's first clause is
  satisfied **in part**, and the part it is not satisfied in is named in its own
  row.
- **No Run has ever been started from a browser, and none can be.** **No
  permission to publish has ever been granted from one, and none can be.**
- **One browser, one operator, one process.** A second browser needs a restart.
  Nothing here was tested against two people, two machines, or a browser that is
  not Chromium.
- **No unattended consumer exists, and no timer has ever run.**

## After the report — the one thing Fabio settled, and the defect his answer named

> Recorded here rather than in a later ADR because it closes something **this
> ADR filed as open**, it happened while this ADR was still **Proposed**, and it
> follows ADR-0032's own precedent for an owner's decision arriving after a
> closing report.

**He kept invariant 5 and required resume**, in his own words, on 2026-07-29:

> _"I would keep invariant 5 and build resume. 'Resumable' is not incidental
> wording here; it is part of the intended semantics of a durable Run. The fact
> that the mechanism is still missing should be treated as an implementation gap,
> not resolved by weakening the invariant to match the current implementation.
> This increment makes that gap concrete: we should not expose a 'resume' control
> until the underlying resume semantics are real, but neither should we redefine a
> Run simply because that capability has not been implemented yet."_

**What it closes.** ADR-0032 D-L item 3 recorded the discrepancy and left it "for
Fabio to settle"; this ADR carried it forward unchanged. It is settled, and the
answer is recorded in `docs/engineering/development-loop.md` § "Standing
decisions" § 4, where destinations live — **not** in §7, because a deferral entry
is something the product has decided not to build until a trigger fires, and this
is the opposite. The build order gains a **seventh** step, and increment 26 is it.

**What changed in the code, and it is small on purpose.** Nothing was built. Three
sentences stopped saying "Resume is **deferred**" and now say "Resume is **not
implemented yet**" — in the projection's own comment, in the run timeline, and in
the line Studio prints for an interrupted Run. "Deferred" implied it might never
arrive; "not implemented yet" is what is true. **No surface gained a resume
action**, which is the second clause of his decision and is the one a future
session is most likely to get wrong: the semantics come first, the mechanism
second, the control last.

**And the defect his answer named, which is worth more than the decision.** He
asked why the session had not answered it itself, and he was right that it was
obvious. The two options were never symmetric: **building a missing mechanism is
work a session decides and records; deleting a claim so the gap disappears is the
only one of the two that changes what the product is.** This ADR's own closing
report offered them as a fair coin, because ADR-0032 had filed them that way and
two sessions carried the framing without re-examining it — which the development
loop already forbids in as many words: _"A session that finds itself about to ask
for one of them has found a defect in this section, not a decision point."_

The rule is now written where it can bind rather than left as a lesson:
**"Standing decisions" § 1 gains "an asymmetric choice is not a question"**, with
this as its worked example. The general form — an implementation gap is closed by
implementing, and a durable claim is weakened only by a deliberate product
decision that says so in those words — is the part that generalises past resume.
