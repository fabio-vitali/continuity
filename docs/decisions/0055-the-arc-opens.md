# ADR-0055: The Arc Opens — Typed Inspection, Then the Acceptance Surface

- Status: **Proposed** (2026-08-01, awaiting the increment-32 closing report)
- Date: 2026-08-01
- Scope: runtime increment 32 — the Studio-completion arc's first increment,
  travelling through Continuity as ADR-0054 D-A item 3 requires. Two halves in
  one increment, in a bound order: first the `inspectSignal`/`inspectCase`
  typing job (ADR-0053 D-F item 1, by `C11`'s recipe), then the arc's first
  admitted acts — **the three artefact acceptances and Case opening from the
  served page**. Two public contracts are born, versioned from birth; no other
  contract moves. The increment is carried by the implementation session
  directly; the delegated landing path stays open and is not used here, with
  the reason recorded (D-F).
- Stands on **ADR-0054** (the arc's destination and the loop's shape — the
  owner's decisions of 2026-08-01, not re-asked), **ADR-0033** (the served
  surface, its refusals, and the cut list this record quotes), **ADR-0050**
  (`C11`'s recipe for moving a public query's return type), and **ADR-0053**
  (D-F item 1's measurement of the typing job). None is re-opened.

## Context

The owner's target for the arc is recorded and binding: **Studio gains every
act except the publish grant** (ADR-0054 D-A item 1, D-E). Nothing was admitted
there; each act enters through its own increment's design session with its
recorded trigger quoted in full, observation first. This is the first such
session.

Two duties bound the increment's shape before any choice was made. The arc
opens with the `inspectSignal`/`inspectCase` typing job, **before any new act
is built on the untyped queries** — `C11`'s lesson is that every surface built
on an untyped document adds defaulting accessor sites that must then be
converted, and `studio.ts` carries **44** of them today over exactly these two
documents (ADR-0053 D-F item 1). And the first act the arc admits is the
acceptance surface, because ADR-0054 D-E's sketch — acceptances first, then
Signal recording, then the resident process and Run start — puts the judgment
acts before the work acts.

## D-A. One increment, two halves, in a bound order

**Decision: increment 32 is the typing job followed by the acceptance surface,
in that order, as one increment.** Not the typing job alone.

Three reasons, recorded because the design brief required the answer either
way:

1. **The standing objective says fewer increments, not thinner ones**
   (`development-loop.md` §"Standing decisions" 3). The typing job alone is a
   bounded mechanical conversion with a known recipe — 44 accessor sites, two
   schemas, one generated type each — and as a whole increment it would be
   thin: its only surface-visible change is a `schema_version` field.
2. **The ordering rule the typing job exists for is satisfied exactly by
   sequencing inside one increment.** The rule is "before any new act is built
   on the untyped queries" (ADR-0054 D-F item 5), not "one increment earlier
   than any new act". The implementation order is bound: the typing checkpoints
   land and go green before the first acceptance-surface checkpoint begins.
3. **The acceptance surface is the very surface the typing job protects.**
   Built in this order, no new defaulting accessor site over these two
   documents ever exists: the surface's first line is written against typed
   documents.

## D-B. The contract move: two inspection contracts are born

`inspectSignal` and `inspectCase` return `Record<string, unknown>`: two
derived-at-read-time documents, printed publicly by `continuity inspect signal
--format json` and `continuity inspect case --format json` and consumed
wholesale by the Studio snapshot — exactly the position `explainRun` was in
before `C11`.

**Decision: the two documents become canonical contracts by `C11`'s recipe
(ADR-0050 D-E), born versioned.** `signal-inspection.schema.json` and
`case-inspection.schema.json` enter `packages/contracts/schemas/` at
`0.1.0` and join `RECORD_SCHEMAS`, so the generator compiles them and the
in-memory types are `Camelize<…>` exactly as every other record's are. The
queries return the generated types; the CLI converts once at the edge with the
same `toRecord` every surface uses; Studio converts not at all — the 44
defaulting accessor reads become field accesses the type checker judges, and
the count goes to **zero**. A `CURRENT_*` constant names what the runtime
emits, exactly as `CURRENT_RUN_EXPLANATION_VERSION` does.

**Why this is a birth and not a bump, said plainly.** Neither document has ever
carried a `schema_version`, and neither has ever been decoded back: they are
compositions a reader consumes in-process or prints. There is no historical
document to decode and therefore **no companion `-through-` schema and no
decoder** — the honest counterpart of `C11`'s rule that the decoder checks
nothing a schema can check is that a document nothing ever re-read needs no
decoder at all. Adding `schema_version` to the printed output is additive.

**What does not move:** the event envelope stays `0.11.0`, the run explanation
`0.6.0`, procedure-definition `0.4.0`, the semantic convention `0.3.0`. Lane
2's `contracts:check` must report exactly these two births and nothing else; a
third move is a design-level conflict and the session stops. The Studio
snapshot DTO itself stays a typed DTO and not a schema — its trigger, a second
consumer outside this repository, stands unfired (ADR-0032 D-I, ADR-0033 D-R).

## D-C. The admitted acts, each with its trigger — observation first

### 1. The three artefact acceptances

**The observation:** on 2026-08-01 the owner, asked what a complete Studio
means, **selected the target in which Studio gains the three artefact
acceptances** — with Signal recording, Case opening and Run start beside them
and the publish grant excluded (ADR-0054 D-A item 1). This is an owner firing,
the same class as entry 11's — fired by the owner's own request rather than by
the operator the trigger anticipated, who has not independently appeared. That
is stated rather than smoothed.

**The trigger, in ADR-0033's own words, unrewritten:** accepting a Procedure, a
Brief or a Profile from one was cut with the trigger _"the first operator who
must accept an artefact without a terminal"_.

**What is admitted is the minimal form:** accepting a **Procedure**, a
**Brief**, or a **Profile** from the served page, through the same three
application commands the CLI calls — `acceptProjectProcedure`,
`acceptProjectBrief`, `acceptProfileProposal` — under the bounds of D-D. The
cut-list item gains a state; its wording moves nowhere.

### 2. Case opening

Case opening carries **no recorded trigger, because it was never cut with
one**: ADR-0033 D-F's may-never-record list does not name it, and the
carried-forward cut list does not name it. It was simply not built — the write
surface was bounded to the one act the record proposed. It enters here on the
same decision of 2026-08-01, which names it by name — the owner's selected
target includes _"Case opening"_ (ADR-0054 D-A item 1) — and D-E's sketch
places it beside the acceptances, where it structurally belongs: opening a Case
from a committed proposal is the same shape as accepting a committed artefact —
the substance lives in a reviewed document in the project's own tree, and the
page contributes no part of it. `openCaseFromProposal` is the command, exactly
as the CLI calls it.

### What is deliberately not admitted, each trigger unmoved

- **Run start** — trigger: _"the increment in which a resident process
  exists"_. Unfired; no resident process exists and none is built here.
- **The publish grant** — trigger: _"entry 11's authentication story gaining a
  factor the OS user boundary does not already provide"_. Unfired, excluded
  from the arc's destination by the owner himself, and this record does not
  soften it. **The endpoint set still has no parameter that could grant one.**
- **Signal recording** — cut structurally: the page would be constructing a
  domain payload, which is what guard 15 exists to refuse. The arc will need a
  design that keeps that true; it is not this increment's.
- **Live updates of any kind** — nothing here needs one. Every new act is a
  native form post with Post/Redirect/Get, so guard 15's claim about the
  bundle — it calls nothing — survives untouched, and so does guard 9's zero
  allowlist under `apps/studio/`.
- **Entry 11's machinery half** — versioned OpenAPI, principal records, MCP
  surfaces — trigger unchanged.

> **Dated note, 2026-08-04 (ADR-0062 D-3). The heading over this list is wrong
> about one of its five bullets, and nothing above is reworded.** The
> live-updates bullet gives a **reason** and names no trigger — which is
> accurate in the bullet and false in the heading, because "each trigger
> unmoved" asserts that each has one. Live updates were cut in ADR-0031 D-A
> under a heading reading _"Cut, each with its **reason** recorded"_, and they
> are not among ADR-0033's four carried-forward cut acts.
>
> **The same shape is repeated in two later records**, and neither is rewritten
> either: **ADR-0056 D-G**, whose heading is _"Deliberately not admitted, each
> trigger unmoved"_ over a list that includes live updates, and **ADR-0060 cut
> 6**, _"No binding selection, no publish grant from the page, no live
> updates — each keeps its own trigger, unchanged"_ — a sentence wrong twice,
> since ADR-0061 D-5 had already ruled that binding selection has no trigger
> either.
>
> **What is true now** lives in ADR-0062 D-2: live updates are refused in three
> parts, and exactly one of the three carries a trigger — an automatic
> whole-page refresh, cut with words written there for the first time and **not
> fired**. Nothing entered or left the deferral ledger, and no existing
> trigger's wording moved.

## D-D. The structural rule: the record proposes, the page echoes, the server re-derives

ADR-0033 D-E's bound — the browser can only send an act the record itself
already proposed — **is the design of this increment, extended to four more
acts**. Three clauses, each binding:

1. **The record proposes.** The snapshot derives new complete
   `StudioNextCommand` lines from the record and the project's own tree: a
   committed project Procedure at a version the ledger has not accepted; a
   committed Brief the ledger has not accepted; a pending Profile proposal the
   rescan wrote; a committed Case proposal the ledger has not opened. The
   awaiting-count on the masthead counts them, from the same derivation the
   views use (ADR-0033 D-L). No derivation invents work: each reads what a
   person put in the tree or what the runtime recorded, deterministically.
2. **The page echoes.** A control exists only on a line the snapshot marked
   complete, and the page sends only the act's identity and the human's
   choices within it — the reason code, chosen from the codes carried in the
   payload with none pre-selected (ADR-0033 D-E item 2); and for Case opening,
   **the Signal the Case answers, chosen from the record's own open Signals
   and never typed**. The page constructs no domain payload: no title, no
   condition, no definition text, no digest ever originates in the browser —
   guard 15's line, now holding for five acts instead of one.
3. **The server re-derives.** Before recording anything the server replays the
   ledger freshly and re-derives that the act is still proposed — an artefact
   already accepted, a proposal already opened, a digest that no longer
   matches the committed bytes are refusals with the product's own sentence,
   never a supersession from a browser (the same bound that made increment
   25's naive server red). The artefact's bytes come from the project's own
   tree, loaded server-side by the same loaders the CLI route uses; **no
   request value is ever joined to a path**, and the served module still
   imports neither `node:fs` nor `node:path` — locations derive from the
   record and the repository's own conventions, behind ports.

**The Profile acceptance's minimal form, bounded here so the implementation
does not have to guess:** the served page accepts a pending proposal **as
proposed**, with a reason. The selections the CLI offers at acceptance time —
the test script, `--bind-command`, reviewed command bounds — stay terminal
work, printed with the reason per rule 14. A form that composes a Profile is a
page constructing a domain payload, and that is the cut, not the transport.

**Every transport refusal of ADR-0033 D-D applies to every new endpoint
unchanged**: the session cookie, the exact `Origin` and `Host`,
`Sec-Fetch-Site`, the CSRF field, the field allowlist, the single content
type, the repeated-field refusal. The byte-identical-transition proof (ADR-0033
D-H) extends to each act: given the same project, artefact, reason, actor,
idempotency key and clock, the CLI's transition and the served endpoint's are
byte-identical. Acceptances record the human-floor Decision through the same
commands; **Case opening records no Decision, because opening is authorship
and not acceptance** — the Case it opens still awaits its acceptance like
every other, and invariant 4 is untouched.

## D-E. What the acceptance surface is judged on

The floor does not move, on any of the four acts. A person still names the
target and still names why; what changes is the input device. Each control
names the act it performs, never the judgment it represents (rule 13); each
target is shown whole — a Procedure's steps and Checks, a Brief's text, a
Profile proposal's facts and diff, a Case proposal's conditions — **on the
screen when the choice is made**, which is more than the terminal shows; and an
act this surface still cannot perform keeps its printed line and its reason
(rule 14). The honest limit after this increment: **a person who will not
operate a CLI can accept every artefact and open every Case, and still cannot
start the work or grant a publish** — entry 12's row says exactly that, and
Run start keeps its terminal.

## D-F. The landing path, sized honestly: not this increment

The owner's grant covers this repository, standing (ADR-0054 D-D), and the
design brief asked this session to scope the arc's implementation as delegated,
publishing Runs here — or to say plainly that the first arc increment is better
carried directly.

**Decision: increment 32 is carried by the implementation session directly.
The delegated path is kept for the next arc increment, and the increment-33
design session scopes its first use.** The reasons:

1. **A Brief is bounded because a human reviews it** — a Brief longer than
   `MAX_BRIEF_BYTES` "is not a thing a human reviews" (the product's own
   sentence). This increment moves a public contract and admits four acts with
   their refusal sets; that is not work one reviewed Brief can honestly bound,
   and splitting it into many delegated Runs manufactures ceremony, not
   assurance.
2. **The verification a contract move needs is the eight lanes and fail-first
   proofs**, not a declared command and a scope Check over a worker's diff —
   which is what a delegated Run can honestly judge.
3. **The first delegated, publishing Run on this repository should not land in
   the increment that is changing the surfaces its own review would be read
   on** — `C11`'s lesson, generalized.

**Named for the increment-33 design session rather than rediscovered:** the
base-branch gap (ADR-0035's finding, increment 28's rule — observe it and say
so). `origin`'s `main` is stale since 2026-07-22, so the first pull request
here will show far more than its increment; the landing must be designed —
what the candidate branch contains, against which base — before the first Run
uses it. And the worker binding entering the accepted Profile is invariant 8's
change half, an increment-sized subject of its own. Nothing about the
product's human floor moves either way.

## D-G. The candidate-identity sentence stays queued

ADR-0050 D-C left the delegation candidate's identity on the record and on no
surface, and ADR-0054 D-F item 3 queued it into the arc, "in whichever arc
increment builds the surface it would appear on". That surface is the Run
surface — the delegation step's panel and the continuation readiness beside
it — and this increment builds the acceptance surface, not that one. **It
rides with Run start's increment**, recorded here so it is not rediscovered.

## D-H. The budgets

- **No new public noun, no new CLI verb, no new event kind, no new Decision
  kind, no new reason code, no new exit code.** The four acts reuse the four
  application commands the CLI calls; the proposal derivations extend the
  existing snapshot query rather than adding a public query.
- **Routes grow beyond three, and stay unversioned** — one client, same
  binary, same trigger for a version prefix (a second client outside this
  repository), unchanged from ADR-0033 D-C.
- **Guard 16 narrows deliberately, and the narrowing is the admission.** Its
  claim becomes _the served surface reaches nothing that runs or publishes_:
  the import allowlist gains the three acceptance commands and
  `openCaseFromProposal` (with whatever loaders serve them, behind ports), the
  Case-opening clause `C10` added moves with the admission, and the
  never-names-a-publish clause and the Run-start bound stay exactly where they
  are. Count stays **nineteen**, each with its positive control and negative
  fixture.
- **Wording rules stay eighteen expected.** Rules 13 and 14 govern the new
  controls; a rule that must move is recorded with its reason, exactly as
  ADR-0033 D-K did.
- **Consumer assertions non-decreasing from 708**; new scenarios enter through
  the declarative engine (guard 19); demo endings move only if a scenario
  earns it, recorded either way.
- **The increment's own paperwork travels through Continuity** (ADR-0054 D-A
  item 3): its ask a Signal in the owner's own words, its design outcomes an
  accepted Brief, its Case opened from the ask, its verification and closing
  claims a Run — all through the packed artifact. Where the newly admitted
  surface can honestly carry one of those acts once the whole chain is green —
  the Brief's acceptance, the Case's opening, the Case's acceptance — that is
  this increment's demonstration, each deliberate, once, recorded verbatim.
  Where the record proposes no such act — no Procedure version and no Profile
  proposal is expected to await acceptance — the report says so plainly, and
  those acts are demonstrated hermetically only.

## D-I. Invariants

**Invariant 4 is exercised in a form it has never been exercised in**: the
human floor's Decisions — for a Procedure, a Brief, a Profile, and a Case —
may each now be recorded from a second surface, and the floor does not move:
same commands, same reasons chosen with no default, no publish grant from a
browser, Run start at a terminal. **Invariant 2** is exercised structurally on
every new endpoint: the surface gains four acts and no authority — it can only
echo what the record proposed. **Invariants 1, 3, 5 and 6** are exercised
through the increment's own paperwork Run, exactly as increment 31 exercised
them. **Invariant 8** is exercised only if a Profile change proves needed; the
closing report says which way it went. **Invariant 7 is not exercised and has
never been demonstrated; no report may present it as exercised.**

## Mechanical deviations (implementation session, 2026-08-01/02)

Recorded per the operating contract. Each is mechanical; none is a
design-level change.

1. **Rule 13 was amended in place rather than moved or added.** Its subject was
   always the control labels, and Case opening's control records no Decision —
   a label reading "Record this Decision" would claim a write that does not
   happen. The rule now names both labels ("Record this Decision"; "Open this
   Case" for the one control that records none), with the amendment's reason
   inside the rule, exactly as rule 7 was corrected in increment 25. Count
   stays eighteen.
2. **The served module's import allowlist gained the readings beside the four
   commands**: `readStudioProposals` (the endpoints' own preflight — the same
   derivation the page's lines come from), `previewProfile` (the Profile
   acceptance re-runs the deterministic rescan freshly), and the
   `ProjectProcedureValidator` type (the rules composed at the root and handed
   in). D-H's "with whatever loaders serve them, behind ports", applied.
3. **Case opening's route is `POST /case/opening`, not under `/decision/`**,
   because opening records no Decision and a route that said `/decision/`
   would claim one. Seven routes total.
4. **The `agent-answer` schema caps cited assertions at five**, so the closing
   submission cites five (the first attempt cited six and was refused by the
   product's own validator, which is the product working).
5. **The `C10` profile-acceptance type fixture converted from negative to
   positive** when `acceptProfileProposal`'s declaration narrowed to
   `ProfileAcceptPorts` — precisely the conversion the fixture's own comment
   instructed for that day, with guard 13 remaining the boundary. The
   thirty-seven type-level fixtures are thirty-five; the two maintained
   documents stating the count moved in the same commit.
6. **The under-lock halves of D-D clause 3 are new command bounds**:
   `onlyWhileUnaccepted` on the two artefact acceptances and
   `onlyWhileUnopened` on `openCaseFromProposal`, beside the existing
   `onlyWhileProposed` — passed by the served surface, not by the CLI, for the
   reasons that flag's comment already states. "Already opened" is content
   equality, because a proposal is copied into the ledger verbatim and content
   is the only identity it has.
7. **The rescan preview's ports narrowed** (`ProfilePreviewPorts`) and its
   rescan half split out as `rescanPreview`, so the snapshot derives the
   pending Profile proposal against the session's own resolved Profile — the
   one-replay property is an executed counter and it still holds. The
   `artifacts` port and the `scanner` joined the Studio read surface, and the
   port-surface proofs were amended deliberately to say so.
