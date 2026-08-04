/**
 * What the served page **may not do**, in one sentence, in one place (ADR-0041
 * D-G).
 *
 * It was written twice — once in `App.tsx` for the page and once in `cli.ts` for
 * the banner the server prints — and the two had drifted by one word, with each
 * variant pinned by its own test. The ladders were defending the drift instead
 * of catching it.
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
 * What it **can** record. Held beside the refusals so that a surface cannot
 * state one half without the other. Opening a Case records no Decision —
 * opening is authorship, and the opened Case awaits its own acceptance —
 * recording a committed Signal envelope records none either — capture is not
 * judgment, and the Signal enters with no authority — and starting a Run
 * records `run.started`, which is work under a Decision already recorded:
 * nothing on the page grants anything, and only a Run whose complete line the
 * record proposes, and whose plan performs no provider write, can be started
 * from it (ADR-0057 D-C).
 */
export const SERVED_SURFACE_CAN =
  'the Decision that accepts a Case, a Procedure, a Brief or a Profile you have read, the ' +
  'opening of a Case from a committed proposal, the recording of a committed Signal envelope ' +
  'the ledger has not captured, and the start of a Run the record itself proposes whole — a ' +
  'fresh attempt of an accepted open Case, a continuation, or a Case’s first Run where its own ' +
  'committed proposal named the Procedure — where its plan performs no ' +
  'provider write';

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
