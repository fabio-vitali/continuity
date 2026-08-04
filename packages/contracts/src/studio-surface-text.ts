/**
 * The page's own sentences, in one place, as values the bundle may import
 * (ADR-0064 D-4).
 *
 * **Why this module exists.** A hand-written sentence in a renderer has no
 * authority. Where the same claim is stated anywhere else — in a wording rule,
 * in a sibling component, in core — the two are copies with nothing relating
 * them, and the ladders defend the drift instead of catching it. That is not a
 * hypothetical here: {@link SERVED_SURFACE_CANNOT} exists because one sentence
 * was written twice and the two had drifted by one word, each variant pinned by
 * its own test (ADR-0041 D-G).
 *
 * **What belongs here, and what does not.** The sort is by one question: *what
 * would have to change for this sentence to become false?* A different
 * **record** makes it a record-claim, and it is composed in core and travels on
 * the payload (ADR-0031 D-G) — that is where every `*_note` field lives. A
 * different **product** makes it a surface-claim, and it belongs here. And where
 * the answer is *nothing, it names the value beside it*, it is a caption and it
 * stays in the renderer: **a rendering of a value cannot go out of sync with the
 * value, because it is computed from it; a claim beside a value can.**
 *
 * **This module imports nothing, and that is the whole reason it can be here.**
 * The bundle may not import `@continuity/contracts/runtime` as a **value**: that
 * barrel re-exports `FORBIDDEN_CLAIMS`, and `studio-wording.ts` says why in its
 * own words — the list is the vocabulary an assertion looks for, and *a page
 * that shipped the list would match it*. Guard 15's forbidden list is four
 * **packages**, and `@continuity/contracts` is on none of them at any subpath,
 * so **what keeps that vocabulary out of the bundle is this subpath and not a
 * guard**. The bundle gains strings, never a module graph.
 *
 * **It is not `studio-capability.ts`.** That module's subject is the one
 * capability sentence *both* the page and the CLI state. These are the page's
 * own sentences, and the CLI renders none of them.
 *
 * **The four control labels moved here from `studio-wording.ts`**, which imports
 * and re-exports them, so `@continuity/contracts/runtime` keeps every export it
 * had. The direction is the point: the module the page may reach imports
 * nothing, and the module the rule lives in imports from it. **Wording rule 13
 * quotes all four and its text is unmoved** — a rule quoting the label it
 * governs is the rule stating its own content, and the constant is derived from
 * the rule rather than the reverse.
 */

/**
 * Rule 13, as a label an assertion can look for.
 *
 * A control is a claim compressed harder than a badge: it is the last thing a
 * person reads before they act, and every word on `FORBIDDEN_CONTROL_LABELS`
 * names a **feeling** rather than a **write**. A component test asserts both
 * halves — that the label is exactly this, and that no forbidden word appears on
 * any control the page renders.
 *
 * "Accept" is on that list even though `case accept` is the command's own name,
 * because a button reading "Accept" is a verdict and the command is an act. The
 * page names the Case's acceptance freely in prose; what it may not do is put
 * the word on the thing a person presses.
 */
export const RECORDING_CONTROL_LABEL = 'Record this Decision';

/**
 * The first control that records no Decision (ADR-0055 D-D): opening a Case is
 * authorship, not acceptance, so a control reading "Record this Decision"
 * would claim a write that does not happen. It names the act it performs — a
 * write, not a feeling — and the opened Case awaits its own acceptance.
 */
export const OPENING_CONTROL_LABEL = 'Open this Case';

/**
 * The second control that records no Decision (ADR-0056 D-B): recording a
 * committed Signal envelope is capture, not judgment. The label names the
 * write it performs, and the Signal enters validated, deduplicated, and with
 * no authority.
 */
export const SIGNAL_CONTROL_LABEL = 'Record this Signal';

/**
 * The third control that records no Decision (ADR-0057 D-C): starting a Run
 * records `run.started`, which is work under a Decision already recorded —
 * the page grants nothing, and the Run it starts is one whose complete line
 * the record itself proposed and whose plan performs no provider write.
 *
 * **It had no reader at all until ADR-0064**, and that is why it is worth a
 * note. It was the newest of the four, it was never re-exported from the runtime
 * barrel, and `grep` outside `dist/` returned exactly its own declaration —
 * while a hand-written copy of its value sat on the control in
 * `ProposalForms.tsx`. A constant with zero readers beside a copy of its value
 * is the wide look's F5 shape in a second population: a widening adds a member
 * nobody named, and nothing fires.
 */
export const RUN_START_CONTROL_LABEL = 'Start this Run';

/**
 * Rule 13's no-default clause, as the legend of the reason choice.
 *
 * The reason is chosen deliberately, with no default and no pre-selection, and
 * **the control that records does not exist until one is chosen**. Both forms
 * that record a Decision state it, and until ADR-0064 both stated it by writing
 * it out.
 */
export const DECISION_REASON_LEGEND = 'Why are you recording it? Choose one; there is no default.';

/** What stands where the control will be, until a reason is chosen (rule 13). */
export const DECISION_REASON_PENDING_NOTE =
  'Choose a reason above. Until you do there is no control here, because recording a Decision ' +
  'without naming why is not something this product does.';

/**
 * The same clause of rule 13, for the one choice that records no Decision: the
 * Signal a Case answers is chosen from the record's own open Signals, with none
 * pre-selected, and never typed (ADR-0055 D-D).
 */
export const CASE_SIGNAL_LEGEND =
  'Which Signal does this Case answer? Choose one; there is no default.';

/** What stands where the opening control will be, until a Signal is chosen. */
export const CASE_SIGNAL_PENDING_NOTE =
  'Choose the Signal above. Until you do there is no control here, because a Case answers an ' +
  'ask, and opening one without naming which is not something this product does.';

/**
 * Rule 15's own content, beside a replayed execution: a continuation re-runs
 * every command and re-evaluates every Check, and the execution it shows is the
 * one the Run it continues recorded.
 */
export const REPLAYED_EXECUTION_NOTE =
  'This is the execution the Run named above recorded, carried verbatim, because it is what ' +
  'actually happened. No model was invoked here.';

/**
 * The boundary promise ADR-0063 D-3 took off the payload and left here.
 *
 * `execution.contains_model_reasoning` was typed `false` and left the payload
 * because it was "a promise, not an observation" — and its sentence stayed
 * hand-written in the renderer. **ADR-0063 D-4 moved a sentence out of a
 * renderer and took its boolean with it; D-3 took a boolean out and left its
 * sentence in.** Same increment, same law, opposite directions, and no
 * instrument could see the second one, because the field it would have named
 * had left. The promise is the operating contract's own: never request or store
 * hidden chain-of-thought.
 */
export const NO_REASONING_CHANNEL_NOTE =
  'No reasoning channel is recorded or shown: the port has no concept of one, so there is ' +
  'nothing to strip. Trust in the answer comes from the grounding Check, not from the model ' +
  'that gave it.';
