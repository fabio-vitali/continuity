# ADR-0033: The Studio That Acts — A Second Writer, and What It May Not Do

- Status: **Proposed** (2026-07-29, awaiting the increment-25 completion report)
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
