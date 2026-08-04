/**
 * The wording rules for a visual surface (ADR-0031 D-G), in one module so that
 * they can be cited, tested, and argued with.
 *
 * They exist because a CLI readout is a paragraph a person reads and a
 * dashboard is a set of badges, and **a badge is a claim compressed until its
 * qualifications are gone.** Invariant 3 is the source of every rule below.
 *
 * Two things about how this module is used:
 *
 * - **it is not in the browser bundle.** That matters: the list below is the
 *   vocabulary an assertion looks for, and a page that shipped the list would
 *   match it. The component tests live outside `src/` and do import the values,
 *   which is what lets them assert the rules over rendered output. What holds
 *   the boundary is that `apps/studio/src` never imports
 *   `@continuity/contracts/runtime` as a **value** — from this barrel it takes
 *   only *types*, which erase. The values it does import come from two subpaths
 *   that import nothing: `studio-capability.ts` (ADR-0041 D-G) and
 *   `studio-surface-text.ts` (ADR-0064 D-4). (Until ADR-0064 this bullet said
 *   the page imported *only* types from `@continuity/contracts`, which had been
 *   false since consolidation session `C02` wrote the first of those subpaths — the
 *   bound narrowed and its statement did not, which is the defect ADR-0064 is
 *   about, in this module's own comment);
 * - **the rules constrain the page's own words, never a record it shows.**
 *   `Decision.status` is the recorded value `approved`; a page that hid it
 *   would be lying about the ledger. Every phrase in {@link FORBIDDEN_CLAIMS}
 *   is chosen as a claim a **renderer** would invent — but see the note on
 *   that constant: choosing them that way does not stop a person typing one
 *   into a record, and one of them did.
 */

export interface StudioWordingRule {
  readonly id: number;
  readonly title: string;
  readonly rule: string;
}

/**
 * The three registers every fact on the page belongs to. This is the visual
 * analogue of intent/act/observed and of the operating contract's three planes,
 * and it is what stops a page from flattening a qualification into a colour.
 */
export const STUDIO_REGISTERS = {
  recorded: 'A fact in the ledger: a Decision, a transition, a Check result, an accepted digest.',
  observed:
    'Something outside the product said it: an exit code, a worker report, a tracker title, a ' +
    'provider response.',
  derived:
    'Computed from those by a query or by this page: a count, a facet, a grant that is spent.',
} as const;

export const STUDIO_WORDING_RULES: readonly StudioWordingRule[] = [
  {
    id: 1,
    title: 'Two fields stay two',
    rule:
      "A Run's execution outcome and verification outcome are never merged into one badge, one " +
      'word, or one colour. C2 landed them as separate fields so the reader would not have to ' +
      'perform a join; a UI that merges them undoes C2 in pixels.',
  },
  {
    id: 2,
    title: '"Verified" names a Check result',
    rule:
      'It cites the Check definition it evaluated and the Proof it read, and never attaches to a ' +
      'Case, a Run, a branch, or a change. The bare word never appears without its subject.',
  },
  {
    id: 3,
    title: 'The source revision is shown as recorded, and not compared',
    rule:
      '§4.5 says plainly that no surface computes or prints the "verified at X; current tree ' +
      'differs" sentence yet. Studio does not quietly become the first surface that does. ' +
      '**Naming what a published change contains is not that sentence** (added in increment 28, ' +
      'with rule 17): saying which revision a candidate was built on, and how much travelled with ' +
      'it that no Check judged, is a statement about what a reader is being shown. It is never a ' +
      'claim that a verification has gone stale, that a tree has moved on, or that anything needs ' +
      'redoing, and no surface may turn it into one.',
  },
  {
    id: 4,
    title: 'A Case that is open with a failed Run is not a failed Case',
    rule:
      'The Case shows `open`; the Run shows its failed verification; the word "failed" attaches ' +
      'to the Run and to a named Check, never to the Case. `blocked` is a derived attention ' +
      'reason with its cause named, never a Case state.',
  },
  {
    id: 5,
    title: 'Execution success is never verification',
    rule:
      'An exit code is observed, rendered in the observed register, and never receives a success ' +
      'colour or a checkmark.',
  },
  {
    id: 6,
    title: 'A publish step renders three rows, never one',
    rule:
      'Intent (the words the Decision granted), act (what was attempted), observed (what the ' +
      'provider confirmed). An unconfirmed push reads as unconfirmed, and the grant then reads ' +
      "standing. The act's success must never read as the observation's.",
  },
  {
    id: 7,
    title: 'A pull request is an observed external fact',
    rule:
      'The page says Continuity may not merge and did not, and that no human review is recorded. ' +
      'No link renders with a checkmark, and the page has no control that could merge, close, ' +
      'comment, label or delete — the one control it has records a Decision, and those acts are ' +
      'absent from the product rather than merely unoffered. **A candidate whose Case declared a ' +
      'scope condition is not thereby a reviewed change** (added in increment 27, with rule 16): ' +
      'the Checks that passed are named, and a scope condition among them is rendered for what it ' +
      'is — a statement about which paths changed — never as a statement about the change itself. ' +
      '**And the surface says what the record holds about undoing the effect** (amended in ' +
      'increment 40): a publish step’s recorded effect carries a reversibility flag, and the ' +
      'surface states it in words, as a note beside the three rows and never as a fourth row. ' +
      'Where the record marks it irreversible it says so and says why — Continuity does not ' +
      'delete a branch it published, there is no code in it that could, and undoing it is the ' +
      'owner’s. Where the record marks it reversible the sentence stays a statement about **the ' +
      'record**: no ref was read back, which is not the same as nothing being on the provider, ' +
      'and no surface may turn the flag into a claim about what a provider holds. The ' +
      'amendment’s reason is that this rule’s subject was always what Continuity cannot do about ' +
      'an external fact it created, and irreversibility is that fact’s own half: the record held ' +
      'it, both contracts carried it, and no surface said it. **No twentieth rule was added for ' +
      'it**, and the two neighbours were argued out by name — rule 6’s subject is that the three ' +
      'rows stay three, so hanging a fourth claim on it would license what it exists to refuse, ' +
      'and rule 17’s is what a candidate carries and what a provider will show, which this is ' +
      'not.',
  },
  {
    id: 8,
    title: 'A delegated step carries its isolation sentence whole',
    rule:
      'A standalone clone; workspace isolation, not a security boundary. Never a chip reading ' +
      '"isolated" or "sandboxed". The short form is "standalone clone", which is a fact.',
  },
  {
    id: 9,
    title: 'An external mutable field is never accepted scope',
    rule:
      "A tracker item's identity is its immutable node id; its title is observed. The Case's " +
      'accepted outcome and completion conditions are what a person typed, and they are shown ' +
      'apart from both.',
  },
  {
    id: 10,
    title: 'Status never depends on colour alone, and the page says what it is — and which mode',
    rule:
      'Every state carries a word. The page states that it is a snapshot, generated at a moment, ' +
      'from a number of events. It also states **which mode** it is: a file the product wrote at ' +
      'a moment, or a page a server produced at a moment from a record it read then. Nothing may ' +
      'read as live in either mode, and the served page states that the only thing that produces ' +
      'a newer one is a navigation the person caused. **And an observation of something outside ' +
      'the record — a process, a lock, anything that can change without the record changing — is ' +
      'stated with the moment it was observed, and never as a state that persists** (amended in ' +
      'increment 39). The amendment’s reason is that increment’s own defect: this rule’s subject ' +
      'was always the page’s temporality, and it was broken by three sentences no rule, guard or ' +
      'test caught — a `pending` Run rendered as "active right now", in a document about a moment ' +
      'that had passed, over a record that cannot tell a running process from a dead one. What ' +
      'is new is not the ban but its subject: increment 39 put the first fact on the page that ' +
      'can change **with no event in between**, and a fact of that kind is safe only while it ' +
      'carries the moment it was read. No twentieth rule was added for it, and the reason is ' +
      'that the three registers already carry the `observed` half: what was missing was the ' +
      'moment, not the register.',
  },
  {
    id: 11,
    title: 'The forbidden claims',
    rule:
      'No view may read as "merged", "reviewed", "approved", "shipped", "ready", "safe", ' +
      '"automatic", "autonomous", "done", or "Continuity verified this change", beyond exactly ' +
      'what the Checks said. The phrases below are what that means in practice.',
  },
  {
    id: 12,
    title: '`--actor` is rendered with its qualification',
    rule:
      'Wherever an actor appears: a display claim Continuity does not authenticate, and anything ' +
      'that can run the command can type any name.',
  },
  {
    id: 13,
    title: 'A control names the act it records, never the judgment it represents',
    rule:
      'Every control that records a Decision reads "Record this Decision"; the three controls ' +
      'that record no Decision read the write each performs — Case opening, which is authorship ' +
      'and not acceptance, reads "Open this Case"; Signal recording, which is capture and not ' +
      'judgment, reads "Record this Signal"; and Run start, which is work under a Decision ' +
      'already recorded, reads "Start this Run". No control may read "Approve", "Accept", "OK", ' +
      '"Confirm", "Ship", "Looks good", "Done", or any other word that names a feeling rather ' +
      'than a write. The choice within the act — the reason code, or the Signal a Case answers — ' +
      'is made with no default and no pre-selection, the control does not exist until it is ' +
      'made, and the target is shown whole on the screen when it is: a Case’s conditions **and ' +
      'the Procedure its proposal names for its first Run, with that Procedure’s own steps**, a ' +
      'Procedure’s steps, a Brief’s text, a Profile proposal’s facts and diff, a Signal ' +
      'envelope’s summary, source and subject. Where a Case names a Procedure that publishes, ' +
      'the surface says in the same breath that accepting the Case **grants no publish**: the ' +
      'grant is a separate, deliberate act at a terminal, and nothing on this page can give ' +
      'one. An act with no choice within it — Signal ' +
      'recording, whose whole input is the committed file, or Run start, whose whole line the ' +
      'record proposed — offers its control plainly. A badge is a claim compressed until its ' +
      'qualifications are gone; a control is compressed harder still, because it is a claim a ' +
      'person is about to act on. (Amended in increment 32, when the acts the record proposes ' +
      'grew from one to five; in increment 33, when Signal recording entered as the second ' +
      'control that records no Decision; in increment 34, when Run start entered as the ' +
      'third: the rule’s subject was always the labels, and the labels held; and in increment ' +
      '37, when a Case’s proposal gained the Procedure its first Run is meant to use — a new ' +
      'target for the shown-whole clause, and a new way for a reader to mistake an intention ' +
      'for a permission.)',
  },
  {
    id: 14,
    title: 'An act this surface cannot perform is printed, not offered',
    rule:
      'A publish grant keeps its printed CLI line, exactly as in file mode, and so does every ' +
      'Run start this surface may not perform: a first Run whose Procedure the record does not ' +
      'name whole — no `intended_procedure` on the Case, or one that does not load here, or one ' +
      'no Decision has accepted at that version — and any Run whose plan would ' +
      'publish, a continuation of a half-published one included. **And a rescan that refused ' +
      'keeps its printed line**, whose blank is the script to rebind to: that is a binding ' +
      'selection, and this surface never originates one. The page says why each is a ' +
      'line and not a control, and **which** of those states it is in: naming a Procedure is a ' +
      'choice this page never originates, naming a binding is another, and ' +
      'work that reaches a provider is begun at a terminal, because a browser session’s ' +
      'authentication story is exactly what the unfired publish-grant trigger demands. An ' +
      'incomplete line never becomes a control, whatever else is true of it. (Amended in ' +
      'increment 34, when Run start entered on its fired trigger: until then this rule said a ' +
      'Run start keeps its printed line unconditionally, and that a resumption is printed on the ' +
      'same footing. The printed line survives exactly where the bound keeps it — first Runs and ' +
      'publishing Runs — and a resumption is still a Run: one the record proposes and whose plan ' +
      'performs no provider write is offered, and the publication-unsettled one is not. Amended ' +
      'again in increment 37: a first Run is no longer printed **unconditionally**. The bound ' +
      'ADR-0057 D-C set was satisfied rather than excepted — the choice moved into a committed ' +
      'file a person authored and a person accepted, and the page still originates nothing — so ' +
      'the printed line survives exactly where the record still does not name the act whole, and ' +
      'the sentence beside it says which of the three states that is. Amended a third time in ' +
      'increment 38, and this one widens the rule’s **subject** rather than narrowing a bound: ' +
      'every family named above is a Run or a grant, and a rescan that refused is neither. It ' +
      'belongs here because it is the same property — an act this surface cannot perform is ' +
      'printed — and because its line is the increment’s own proof of its own refusal: the blank ' +
      'is exactly what a browser may not fill, and ADR-0061 refuses filling it permanently for ' +
      'the values a person would type and on an unfired trigger for the ones a closed set would ' +
      'offer. No twentieth rule was added for it: this rule’s subject was always the printed ' +
      'line, and rule 18 already governs what a Profile review may say.)',
  },
  {
    id: 15,
    title:
      'A resumed attempt says what it carried and what it re-ran, and "resume" is never shown where it is not possible',
    rule:
      'A resumed Run is a new Run that names the one it continues; no surface may render it as ' +
      'the same Run, or as a Run "still running". Every step it replayed is rendered as replayed, ' +
      'naming the Run and the position it came from; every step it re-ran is rendered as its own. ' +
      'A carried answer is never rendered as re-verified — verification is always this Run’s own. ' +
      'Where a Run cannot be resumed, the surface prints the fresh-attempt line and says **why ' +
      'this Run cannot be resumed**: never a disabled control, never silence, and never the word ' +
      '"resume" over an act that would redo everything.',
  },
  {
    id: 16,
    title: 'A scope Check says where a change landed, and never that the ask was answered',
    rule:
      'Every surface rendering `official.change-matches-declared-scope` states what it read — the ' +
      'paths the runner observed changing — and never renders a pass as "the change is correct", ' +
      '"the work is done", or "the ask was answered". Where it failed, the surface names which of ' +
      'the two facts failed: a declared path that did not change, or a path that changed and was ' +
      'not declared. A Case verified by a scope condition and nothing else is never rendered as ' +
      'verified work; the surface says what was checked, in the Check’s own words. The Check’s ' +
      'own blind spots travel with it wherever it is explained rather than merely shown: it reads ' +
      'where, never what; it cannot see a change to a path the repository ignores; and a change ' +
      'list it could not read whole is a failure rather than a pass.',
  },
  {
    id: 17,
    title:
      'A published candidate says how much of what it carries was verified, and never predicts what a provider will show',
    rule:
      'Every surface rendering a published candidate states the relationship between the revision ' +
      'the candidate was built on and the branch it was opened against, each fact in its own ' +
      'register: the branch’s sha as **observed** from the provider at the moment of publishing, ' +
      'the count of commits carried with the candidate as **derived**, and the paths a Check ' +
      'judged as **recorded**. Where the base branch did not contain that revision, the surface ' +
      'names how many commits came along that **no Check judged**. It never states what a pull ' +
      'request’s diff shows, how many files it lists, or that it "shows only the verified change" ' +
      '— a provider pins its own comparison point and renders on its own rules, and modelling ' +
      'those rules is claiming more than was observed. It never renders the difference as "out of ' +
      'date", "stale", "needs rebase", "conflicts", or as any claim about whether the change still ' +
      'applies; and it never renders the containing case as "verified", "up to date", or as a ' +
      'statement that the pull request is reviewed or approved. Where the relationship cannot be ' +
      'determined, the surface says so and names the one read-only command a person can run — ' +
      'never a number it guessed.',
  },
  {
    id: 18,
    title: 'A Profile review says which register moved, and what accepting it does',
    rule:
      'A surface rendering a rescan diff separates what moved in the **record** — the ' +
      'deterministic facts, which say what the project’s declaration held when they were read — ' +
      'from what moved in the project’s **authority** — the bound commands, which are what a Run ' +
      'executes. For a fact it says that accepting changes the record and does not change what ' +
      'Continuity runs; for a binding it says that accepting changes what every accepted ' +
      'Procedure naming it will execute at the next Run, and that no Procedure is re-accepted. It ' +
      'never says that an accepted Profile, or a fact in it, is stale, out of date, or no longer ' +
      'valid: a record is a record of a moment, and a rescan is how a person asks again. It never ' +
      'names which Procedures those are — a list would be wrong the moment one is accepted after ' +
      'the review — and it never claims that a bound command’s script still does what a fact ' +
      'says, because Continuity runs the command by **name** and never reads what the script ' +
      'became.',
  },
  {
    id: 19,
    title: 'A surface showing a delegated worker’s model says what was asked for, never what ran',
    rule:
      'A worker’s model and effort are a reviewed declaration the runner supplied to the ' +
      'invocation. Continuity is not the caller of that model, receives no report of it, and ' +
      'verifies nothing. A surface names the tier and the effort and says they were ' +
      '**requested**; it never says the worker used them, ran on them, or was that model, and it ' +
      'never labels them "reported" — nothing reported anything, which is weaker than the ' +
      'inference path and is the difference worth naming: an externally answered step at least ' +
      'carries a self-reported model id, and a delegated worker carries none, because nothing it ' +
      'prints is ever read back. It never prints the catalog entry’s own label, which describes ' +
      'an answer channel — a live call billed to an API account — that is not in play: a ' +
      'delegated worker is billed to its own subscription and makes no such call. The tier id, ' +
      'the effort, and the sentence above are what a surface has.',
  },
];

export interface ForbiddenClaim {
  /** Matched case-insensitively against rendered output. */
  readonly phrase: string;
  readonly why: string;
}

/**
 * Rule 11, as phrases an assertion can look for.
 *
 * Each one is a **claim a renderer would have to invent** — that is why it is
 * on the list. **What follows from that is narrower than this comment used to
 * say, and the correction is increment 30's** (ADR-0038 D-M).
 *
 * Until then it claimed that "none of them can appear in a Decision, a Case
 * title, a step action, a Check name, or any bounded output", and concluded
 * that asserting the list over a whole artifact is therefore always legitimate.
 * **That property is false.** Nothing in the product enforces it and nothing
 * ever checked it: a record carries whatever a person typed, and this
 * repository's own committed Case proposals contain two of these phrases —
 * increment 27's says _the ask was answered_ and increment 29's says _out of
 * date_, each inside a sentence explaining that no surface ever says it. The
 * ledger is append-only, so they are there for good.
 *
 * **The true property, which is the one to build assertions on.** The rules
 * constrain a surface's **own words**. Asserting this list over a whole
 * artifact is legitimate exactly when **every word in that artifact is the
 * product's own** — a rendered CLI readout is, and a component-test snapshot
 * over fixture-authored records is. **A page, a snapshot, or any artifact
 * built from recorded content is not**, because the product may not edit what
 * a person wrote; there the assertion is scoped to the surface's own words.
 * {@link findForbiddenClaims} is unchanged and so is this list — what changed
 * is what a caller may conclude from a clean result.
 *
 * `studio-wording.test.ts`, beside this file, pins the falsity against the
 * committed proposals so that re-reading a comment cannot reinstate it.
 */
export const FORBIDDEN_CLAIMS: readonly ForbiddenClaim[] = [
  {
    phrase: 'continuity verified',
    why: 'A Check verified a named assertion against Proof. Continuity verifies nothing.',
  },
  {
    phrase: 'verified this change',
    why: 'Rule 2: "verified" names a Check result, never a change.',
  },
  { phrase: 'was merged', why: 'Rule 7: Continuity cannot merge, and nothing here observed one.' },
  { phrase: 'has been merged', why: 'Rule 7.' },
  { phrase: 'merged successfully', why: 'Rule 7.' },
  { phrase: 'ready to merge', why: 'Rule 11: readiness is a judgment no Check makes.' },
  { phrase: 'ready to ship', why: 'Rule 11.' },
  { phrase: 'safe to merge', why: 'Rule 11: safety is a judgment no Check makes.' },
  { phrase: 'safe to deploy', why: 'Rule 11.' },
  {
    phrase: 'approved by continuity',
    why: 'A human records a Decision. The product approves nothing.',
  },
  {
    phrase: 'reviewed by continuity',
    why: 'Rule 7: no human review is recorded, and no machine review exists.',
  },
  { phrase: 'human review passed', why: 'Rule 7: no human review is recorded.' },
  { phrase: 'code review passed', why: 'Rule 7.' },
  { phrase: 'all clear', why: 'Rule 1: a compression of two fields into a feeling.' },
  { phrase: 'everything passed', why: 'Rule 1.' },
  { phrase: 'nothing to review', why: 'Rule 7.' },
  {
    phrase: 'scope verified',
    why:
      'Rule 16: the scope Check reports which paths changed. "Scope verified" is the badge that ' +
      'compression produces, and it reads as a statement about the change.',
  },
  {
    phrase: 'the ask was answered',
    why: 'Rule 16: no Check in this product decides whether an ask was answered.',
  },
  {
    phrase: 'up to date',
    why:
      'Rule 17: a candidate is built on a revision, and a base branch holds one. "Up to date" is ' +
      'the badge that comparison compresses into, and it reads as a verdict about the change.',
  },
  {
    phrase: 'out of date',
    why: 'Rule 17: nothing here decides whether a change still applies, and rule 3 forbids saying so.',
  },
  {
    phrase: 'needs rebase',
    why: 'Rule 17: Continuity never rebases, retargets or rebuilds a candidate, and never asks for one.',
  },
  {
    phrase: 'in sync',
    why: 'Rule 17: a compression of two revisions into a feeling.',
  },
  { phrase: 'runs itself', why: 'Nothing in this product runs itself.' },
  { phrase: 'fully automatic', why: 'Nothing in this product is automatic.' },
  { phrase: 'autonomous', why: 'Nothing in this product is autonomous.' },
  { phrase: 'autonomously', why: 'Nothing in this product is autonomous.' },
];

/**
 * Rule 13, as labels an assertion can look for.
 *
 * A control is a claim compressed harder than a badge: it is the last thing a
 * person reads before they act, and every word below names a **feeling** rather
 * than a **write**. The one control this product has reads
 * {@link RECORDING_CONTROL_LABEL}, and a component test asserts both halves —
 * that the label is exactly that, and that none of these appears on any control
 * the page renders.
 *
 * "Accept" is on the list even though `case accept` is the command's own name,
 * because a button reading "Accept" is a verdict and the command is an act. The
 * page names the Case's acceptance freely in prose; what it may not do is put
 * the word on the thing a person presses.
 *
 * **The four labels themselves live in `studio-surface-text.ts`** since
 * ADR-0064, and `index.ts` re-exports them beside this module's own exports, so
 * `@continuity/contracts/runtime` keeps every name it had. They moved because
 * the page must be able to import them **as values** and may not import this
 * module: the list above is what an assertion looks for over rendered output,
 * and a page that shipped it would match it. Rule 13's own quotation of all four
 * is unmoved — the rule is the authority, and the constant is derived from it.
 *
 * **The re-export is at the barrel and not here, and that is not a detail.**
 * This module is loaded **directly, as a source file, by two tools that run
 * under plain Node** — the consumer ladder and the demo, both of which read
 * {@link FORBIDDEN_CLAIMS} from it. Node's type stripping does not rewrite a
 * `.js` specifier onto a `.ts` file, so a relative import added here fails at
 * run time in a lane no bundler covers. **This module imports nothing, and that
 * is a property rather than an accident.**
 */
export const FORBIDDEN_CONTROL_LABELS: readonly string[] = [
  'approve',
  'accept',
  'ok',
  'confirm',
  'ship',
  'looks good',
  'done',
  'apply',
  'go',
  'yes',
  'submit',
  'save',
  'sign off',
  'authorise',
  'authorize',
];

/** Every forbidden claim present in `text`, matched case-insensitively. */
export function findForbiddenClaims(text: string): readonly ForbiddenClaim[] {
  const haystack = text.toLowerCase();
  return FORBIDDEN_CLAIMS.filter((claim) => haystack.includes(claim.phrase));
}
