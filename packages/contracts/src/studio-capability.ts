/**
 * What the served page **may not do**, in one sentence, in one place (ADR-0041
 * D-G) — and, since ADR-0065, every other fact the page and the CLI both state.
 *
 * It was written twice — once in `App.tsx` for the page and once in `cli.ts` for
 * the banner the server prints — and the two had drifted by one word, with each
 * variant pinned by its own test. The ladders were defending the drift instead
 * of catching it.
 *
 * **The rule that failure teaches, written down at last** (ADR-0065 D-1):
 *
 * > Where two surfaces state one fact, neither of them writes the sentence.
 * > Each writes its own opening and its own closing around one clause.
 *
 * That is the pattern {@link SERVED_SURFACE_CANNOT}'s own note has described
 * since `C02` wrote it, and for three increments it was a description of two
 * constants rather than a rule about a boundary. It is a rule now, and the
 * clauses below are what it produced: seven facts that the page, the served
 * banner, `--help` and one usage refusal each stated in their own words, one of
 * which had been **false in shipped output since increment 25**.
 *
 * **How the words were chosen, so that no session invented one** (ADR-0065 D-2):
 * *the more qualified wording wins, reduced to a clause; each surface keeps its
 * own opening and its own closing.* Every clause here is assembled out of words
 * that were already written by somebody looking at one of those surfaces, and
 * where two variants each carried a qualification the other dropped, the clause
 * keeps both.
 *
 * **A clause supplies no subject.** The surface does — "It …", "The link …",
 * "They …" — because one is read in a browser and the other in a terminal, and
 * a shared sentence would make both read like neither.
 *
 * **This module imports nothing, and that is the whole reason it can be here.**
 * The page and the CLI live in two apps, and an app may not import an app. The
 * only package the Studio bundle may reach is this one — and it may not reach
 * `@continuity/contracts/runtime`, because `studio-wording.ts` says why in its
 * own words: the forbidden-claim vocabulary is what an assertion looks for over
 * rendered output, and *a page that shipped the list would match it*. So the
 * sentence lives at its own subpath, `@continuity/contracts/studio-capability`,
 * which pulls in nothing else at all: the bundle gains one string, not a module
 * graph.
 *
 * **Importing nothing is a constraint here, not an accident.** Two tools load
 * this file directly, as a source file, under plain Node — the packed-consumer
 * ladder reads {@link SERVED_SURFACE_CAN} and {@link SERVED_SURFACE_CANNOT} out
 * of it — and Node's type stripping does not rewrite a `.js` specifier onto a
 * `.ts` file. A relative import added here fails lane 4, which is the one lane
 * no bundler covers (ADR-0064 deviation 4).
 */

/**
 * The acts the served surface cannot perform. It is a clause, not a sentence:
 * each surface writes its own opening and its own closing, because one is read
 * in a browser and the other in a terminal. Until increment 32 it also named
 * the three artefact acceptances; the owner's selection of 2026-08-01 fired
 * their trigger, and they moved to the other half (ADR-0055 D-C). Until
 * increment 33 it also said "cannot record a Signal"; the structural admission
 * — the ask lives in a committed envelope file, and the page constructs no
 * part of it — moved that act to the other half too (ADR-0056 D-B). Until
 * increment 34 it began "cannot start a Run"; Run start entered on its fired
 * trigger (ADR-0057 D-B, D-C), and what remains here is exactly the bound
 * that kept it out: nothing on this surface reaches outside this machine.
 * Until increment 37 it said "cannot start a first Run of a Case, whose
 * Procedure a person names at a terminal": a Case's committed proposal may now
 * name that Procedure, so what the surface cannot do is **originate** the
 * choice, which is what the clause always meant (ADR-0060 D-A).
 */
export const SERVED_SURFACE_CANNOT =
  'cannot start a first Run whose Procedure no committed Case proposal named — that choice is ' +
  'authored in a reviewed file, never here; cannot ' +
  'start or continue any Run whose plan would publish; and cannot grant, spend, or authorise ' +
  'any effect outside this machine';

/**
 * The four fragments {@link SERVED_SURFACE_CAN} is composed of — four rather
 * than seven, because the four Decision acceptances share one verb, and a
 * clause per act would state that verb four times (ADR-0066 D-7). Each is a
 * fragment of the one sentence, never a sentence of its own: it supplies no
 * opening and no closing, exactly as the composed clause supplies neither to
 * the surfaces that render it.
 *
 * The lane-5 map beside `ROUTE_PER_ACT` names which fragment states each act,
 * so an eighth act fails to compile before it fails any assertion, and an
 * orphan assertion keeps every fragment describing something. The map cannot
 * live here: `StudioActKind` is declared in a module this one may not import,
 * because two tools load this file directly under plain Node (lane 4).
 *
 * **Declared above the composition on purpose**: module-scope constants are
 * evaluated in order, and a composition reading a fragment declared below it
 * is the trap increment 42 hit (ADR-0065 deviation 4).
 */
export const SERVED_SURFACE_CAN_ACCEPT =
  'the Decision that accepts a Case, a Procedure, a Brief or a Profile you have read';

export const SERVED_SURFACE_CAN_OPEN = 'the opening of a Case from a committed proposal';

export const SERVED_SURFACE_CAN_RECORD_SIGNAL =
  'the recording of a committed Signal envelope the ledger has not captured';

export const SERVED_SURFACE_CAN_START_RUN =
  'the start of a Run the record itself proposes whole — a fresh attempt of an accepted open ' +
  'Case, a continuation, or a Case’s first Run where its own committed proposal named the ' +
  'Procedure — where its plan performs no provider write';

/**
 * What it **can** record. Held beside the refusals so that a surface cannot
 * state one half without the other. Opening a Case records no Decision —
 * opening is authorship, and the opened Case awaits its own acceptance —
 * recording a committed Signal envelope records none either — capture is not
 * judgment, and the Signal enters with no authority — and starting a Run
 * records `run.started`, which is work under a Decision already recorded:
 * nothing on the page grants anything, and only a Run whose complete line the
 * record proposes, and whose plan performs no provider write, can be started
 * from it (ADR-0057 D-C).
 *
 * **Composed from its own four fragments since increment 43** (ADR-0066 D-7),
 * and verified byte-identical to the sentence it replaced at the moment of the
 * change — the strongest proof available, and momentary by construction: once
 * the composition is the authority, there is no second statement left to
 * compare against.
 */
export const SERVED_SURFACE_CAN =
  SERVED_SURFACE_CAN_ACCEPT +
  ', ' +
  SERVED_SURFACE_CAN_OPEN +
  ', ' +
  SERVED_SURFACE_CAN_RECORD_SIGNAL +
  ', and ' +
  SERVED_SURFACE_CAN_START_RUN;

/**
 * The **same subject, stated of the other surface** (ADR-0064 D-5.4): what the
 * page a person opens from a file can do, which is nothing.
 *
 * It belongs here rather than in `studio-surface-text.ts` for the reason that
 * module gives for excluding everything else: this **is** the capability
 * sentence, and the two above are its served half. Until ADR-0064 one ternary in
 * `App.tsx` interpolated {@link SERVED_SURFACE_CAN} and
 * {@link SERVED_SURFACE_CANNOT} in the served branch and **hand-wrote the same
 * claim about the other surface** in the file branch — the asymmetry reproduced
 * in the component test ten lines apart, a literal needle for one branch and a
 * constant reference for the other, with the end-to-end suite carrying the
 * needle a third time. It is a clause, not a sentence with its own opening,
 * exactly as its two neighbours are.
 *
 * The file surface's honest limit is stated by six sites the currency register
 * lists together (row 23), and the served page's **footer** is the one of them
 * that lives here. This is not that paragraph: it is the authority note above
 * the views, and row 23's list is untouched by it.
 */
export const FILE_SURFACE_STATEMENT =
  'This page reads the record and changes nothing: it records no Decision, starts no Run, and ' +
  'has no control that could. Where the record shows something awaiting a person, the line that ' +
  'would record it is printed for that person to type.';

// ------------------------------- the facts both surfaces state (ADR-0065) --

/**
 * **Wording rule 14's consequence**: an act this surface cannot perform is
 * printed, not offered.
 *
 * Three variants stood here, and the two that read as friendliest were the two
 * that dropped the qualification: the page said *"the line you would type is
 * printed for you to type at a terminal"* and the banner said *"the page prints
 * them for you to type"*, while `--help` alone said **why**. Rule 14's own
 * subject is that the page *"says why each is a line and not a control"*, so a
 * variant that omits it states something weaker than the rule it is the
 * consequence of. The most qualified wording wins.
 *
 * The rule stays the authority and this constant stays derived from it, and
 * that direction is structural rather than a matter of taste: the module the
 * rules live in declares `FORBIDDEN_CLAIMS` and may never enter the browser
 * bundle, so a renderer can never read a rule (ADR-0064 D-4). This citation is
 * a pointer for a person and not an instrument, and it claims nothing more.
 */
export const SERVED_SURFACE_PRINTS_INSTEAD =
  'the page prints the line and says why it is a line rather than a control';

/**
 * **What served mode does to the filesystem: nothing.**
 *
 * Four sites stated it and one was two words short — the banner said *"It
 * writes no file"* where the page, `--help` and the `--out` refusal all said
 * *"writes no file at all"*. That is ADR-0041 D-G's own description of why this
 * module exists, reproduced exactly, one fact over: the same sentence in two
 * files, drifted, with a test pinning each variant.
 *
 * The fourth site is a **usage refusal** rather than a description — `--serve`
 * with `--out` is refused because there is nothing for `--out` to name — so it
 * keeps its own opening and its own closing around this clause, exactly like
 * the other three.
 */
export const SERVED_SURFACE_WRITES_NO_FILE = 'writes no file at all';

/**
 * **What it binds, and how far that reaches.**
 *
 * No single variant carried every qualification: the page named the port the
 * operating system chose and not the exclusivity, the banner named the
 * exclusivity and not the port, and `--help` named the literal address. This
 * clause keeps all three, and every word in it was written by somebody looking
 * at one of those surfaces. `127.0.0.1` and "the loopback interface" are two
 * names for one thing rather than two facts, so they are stated together, once.
 */
export const SERVED_SURFACE_LISTENS =
  'listens on 127.0.0.1, the loopback interface only, at a port the operating system chooses';

/**
 * **What kind of process it is, and what it leaves behind: nothing.**
 *
 * The most complete statement was the one no reader of the page ever saw.
 * `--help` said *"Nothing detaches, no timer is installed, and nothing survives
 * it"*; the page said only that it ends when the command ends; the banner said
 * only that it is a foreground process. The three qualifications answer three
 * different wrong beliefs a reader can hold — that a server was installed, that
 * a schedule was left behind, that anything outlives the terminal — and the
 * surface that had all three was the one a person reads once, before they start.
 *
 * How each surface is stopped is **not** part of this clause: `Ctrl-C` is what
 * the operator at that terminal presses, so it stays in the banner's own
 * closing.
 */
export const SERVED_SURFACE_IS_FOREGROUND =
  'is a foreground process that ends when the command ends: nothing detaches, no timer is ' +
  'installed, and nothing survives it';

/**
 * **The link, the key, and the session it is exchanged for.**
 *
 * The banner said the link is *spent* once it is opened; `--help` said the
 * session *dies with this process*. Each carried what the other dropped, and
 * both halves are what a person needs before they open the link in the wrong
 * browser. The page states this fact nowhere and does not gain it here — a
 * surface that never stated a fact is not made to start, which is the bound
 * ADR-0065 D-6 keeps.
 */
export const SERVED_SURFACE_ONE_TIME_KEY =
  'carries a one-time key: opening it exchanges the key for a session held in memory, the link ' +
  'is then spent, and the session dies with this process';

/**
 * **What the origin check is, and — the load-bearing half — what it is not.**
 *
 * The page was the more complete of the two: it said what the check *does* stop
 * as well as what it is no defence against, where `--help` gave only the second
 * half. Both name the operating-system user as the security model, which is the
 * operating contract's own boundary and the reason nothing here is dressed up
 * as authentication.
 *
 * The page's own opening — that the machinery does not identify a person, and
 * nothing here claims it does — is stated on **one** surface and is therefore
 * not a copy. It stays in the renderer, counted, exactly as ADR-0065 D-6 says
 * every other unmoved original does.
 */
export const SERVED_SURFACE_ORIGIN_CHECK =
  'stops a web page you happened to visit from sending this server a request, and is no ' +
  'boundary against anything already running as you, which can still read the record this page ' +
  'was built from: the operating-system user is still the security model';
