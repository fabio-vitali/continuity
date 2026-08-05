/**
 * Continuity's own declared suite, as a consumer of Continuity.
 *
 * **What this is, and what it is deliberately not.** This repository wears two
 * hats. As the producer it owns the verification lanes, and every
 * `.test.ts`/`.test.tsx` file belongs to exactly one of them. As a *consumer*
 * it declares one command that a Run may execute, and that command is this
 * file. The two are separate on purpose (ADR-0056 D-C):
 *
 * 1. a delegated Run's declared command runs in a **bare standalone clone** —
 *    no `node_modules`, no build — so the producer's own binding (`test:tap`,
 *    which is vitest) can never serve one. This suite is dependency-free
 *    `node --test`, so it runs in a clone with nothing installed;
 * 2. a Case that opens honestly declares at least one condition that is
 *    **failing at the revision it opened against** (ADR-0035 D-G). No producer
 *    lane may be red at a commit, so a red-first substance condition cannot
 *    live in one. This suite is red while its ask is unanswered, which is
 *    exactly how a consumer's tree honestly looks mid-ask.
 *
 * It is **not** a lane, and no lane runs it. It sits outside the lane walker's
 * subject by the walker's own stated rule — its subject is
 * `.test.ts`/`.test.tsx`/`.spec.ts`/`.spec.tsx`, one file at a time — and not
 * by any exception written for it.
 *
 * **Every assertion here is a source-level reading**, and each one says so in
 * its own name. It reads what `apps/studio/src/` *declares* — a stylesheet
 * rule, a binding, a comparator — and never that a rendered page behaves. The
 * behavioural verdict belongs to the producer's own lanes, which judge the
 * change after it is adopted (ADR-0056 D-F). A reading that passes here is
 * evidence that the work was done in the tree, not that it works on screen.
 *
 * Run it with `pnpm consumer-suite` (or `pnpm consumer-suite:tap`, which is
 * the form the reviewed binding executes).
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

/** Resolve against this file, so a clone's own working directory is irrelevant. */
function read(relative) {
  return readFileSync(new URL(`../../${relative}`, import.meta.url), 'utf8');
}

/**
 * The body of one CSS rule, by selector. Returns `null` when the selector has
 * no rule at all, which is a different failure from a rule that omits a
 * declaration — and the assertion says which.
 */
function cssRule(source, selector) {
  const start = source.indexOf(`${selector} {`);
  if (start === -1) return null;
  const end = source.indexOf('}', start);
  if (end === -1) return null;
  return source.slice(start + selector.length + 2, end);
}

/**
 * Every `const <name> = <something>.filter(` binding in a source, by name. The
 * reading this suite makes of a "split" is exactly this: a rendering that holds
 * some entries back derives the two groups by filtering, and names each.
 */
function filterBindings(source) {
  const names = [];
  const pattern = /\bconst\s+([A-Za-z_$][\w$]*)\s*=\s*[^;]*?\.filter\(/g;
  for (const match of source.matchAll(pattern)) names.push(match[1]);
  return names;
}

/** The text of every `<a …>` opening tag in a source. */
function anchorTags(source) {
  return [...source.matchAll(/<a\s[^>]*>/g)].map((match) => match[0]);
}

/** The text of every `<Disclosure …>` opening tag in a source. */
function disclosureTags(source) {
  return [...source.matchAll(/<Disclosure[^>]*>/g)].map((match) => match[0]);
}

/**
 * The argument text of every `.sort(` / `.toSorted(` call, by balanced parens,
 * so a comparator can be read whole rather than by a line-shaped guess.
 */
function sortCalls(source) {
  const calls = [];
  const pattern = /\.(?:sort|toSorted)\(/g;
  for (const match of source.matchAll(pattern)) {
    let depth = 1;
    let index = match.index + match[0].length;
    while (index < source.length && depth > 0) {
      if (source[index] === '(') depth += 1;
      else if (source[index] === ')') depth -= 1;
      index += 1;
    }
    calls.push(source.slice(match.index + match[0].length, index - 1));
  }
  return calls;
}

/**
 * The owner's first ask, of 2026-08-02: _"ora si sviluppano top-down e
 * costringono a scrollare tutta la pagina"_ — the views run top-down and force
 * a reader to scroll the whole page to reach one. The navigation that names
 * every view already exists; what it does not do is stay on screen. This reads
 * the stylesheet for the declaration that makes it stay.
 */
test('a source-level reading: the view navigation is declared sticky, so no view is reached by scrolling the whole page', () => {
  const source = read('apps/studio/src/styles.css');
  const rule = cssRule(source, '.viewnav');

  assert.ok(rule !== null, 'apps/studio/src/styles.css declares no `.viewnav` rule at all.');
  assert.match(
    rule,
    /position:\s*(sticky|fixed)\b/,
    'the `.viewnav` rule declares no `position: sticky` (or `fixed`), so the navigation scrolls ' +
      'away with the page and every view is still reached by scrolling to it.',
  );
  assert.match(
    rule,
    /\btop:\s*[^;]+;/,
    'the `.viewnav` rule declares a sticky position and no `top` offset, and a sticky element ' +
      'with no offset never sticks.',
  );
  assert.match(
    rule,
    /z-index:\s*[^;]+;/,
    'the `.viewnav` rule declares no `z-index`, so a navigation that stays on screen is painted ' +
      'under the content that scrolls beneath it.',
  );
});

/**
 * The owner's second ask: _"ora sono presenti anche oggetti completati e fanno
 * perdere il focus su oggetti 'hot'"_ — completed objects sit among the live
 * ones and take the attention away from them. The reading: each view that
 * carries completed objects derives two groups by filtering, names both, and
 * puts the completed group inside a disclosure whose own label carries the
 * count — so the page says what it is holding back and offers all of it.
 */
test('a source-level reading: the Cases and Runs views hold completed objects back, say how many, and offer them whole', () => {
  for (const [file, completedPattern] of [
    ['apps/studio/src/views/CasesView.tsx', /completed/i],
    ['apps/studio/src/views/RunsView.tsx', /completed|finished/i],
  ]) {
    const source = read(file);
    const bindings = filterBindings(source);

    assert.ok(
      bindings.length >= 2,
      `${file} derives ${bindings.length} filtered group(s). A rendering that holds completed ` +
        'objects back derives two: the ones still in play, and the completed ones it holds back.',
    );

    const held = bindings.filter((name) => completedPattern.test(name));
    const shown = bindings.filter((name) => !completedPattern.test(name));
    assert.ok(
      held.length >= 1,
      `${file} names no filtered group for the completed objects; its filtered bindings are ` +
        `${bindings.join(', ')}.`,
    );
    assert.ok(
      shown.length >= 1,
      `${file} names only completed groups; the objects still in play are not derived as their ` +
        'own group, so nothing is actually held back from them.',
    );

    const tags = disclosureTags(source);
    const naming = tags.filter((tag) => held.some((name) => tag.includes(`${name}.length`)));
    assert.ok(
      naming.length >= 1,
      `${file} holds ${held.join(', ')} back and no <Disclosure> label names how many: a view ` +
        'that hides something must say what it is hiding and offer the whole record. ' +
        `Its <Disclosure> labels are: ${tags.join(' | ') || '(none)'}.`,
    );
  }
});

/**
 * The owner's third ask: _"tendenzialmente è preferibile un ordine cronologico
 * inverso, dai più nuovi ai più vecchi"_. Newest-first is a rendering order and
 * needs no new field: every view already carries its own recorded time. The
 * reading is of the comparator's shape — a newest-first comparator names the
 * later operand first, `b` before `a` — which is what this suite can honestly
 * read from source without executing the page.
 */
test('a source-level reading: the Cases, Runs and Signals views are ordered newest-first, later operand named first', () => {
  for (const [file, field] of [
    ['apps/studio/src/views/CasesView.tsx', 'created_at'],
    ['apps/studio/src/views/RunsView.tsx', 'started_at'],
    ['apps/studio/src/views/SignalsView.tsx', 'received_at'],
  ]) {
    const source = read(file);
    const calls = sortCalls(source);
    assert.ok(
      calls.length >= 1,
      `${file} sorts nothing: it renders its entries in the order the record composed them, ` +
        'which is oldest-first.',
    );

    const overField = calls.filter((call) => call.includes(field));
    assert.ok(
      overField.length >= 1,
      `${file} sorts, and no comparator names \`${field}\` — the recorded time this view's own ` +
        `entries carry. Its comparators are: ${calls.map((call) => call.trim()).join(' | ')}.`,
    );

    const descending = overField.filter((call) => {
      const later = call.indexOf(`b.${field}`);
      const earlier = call.indexOf(`a.${field}`);
      return later !== -1 && earlier !== -1 && later < earlier;
    });
    assert.ok(
      descending.length >= 1,
      `${file} sorts over \`${field}\` and names \`a.${field}\` before \`b.${field}\`, which is ` +
        'the shape of an oldest-first comparator. A newest-first comparator names the later ' +
        `operand first: \`b.${field}\` before \`a.${field}\`.`,
    );
  }
});

/**
 * The block of a JSX `<table>` whose `<caption>` contains `needle`, from the
 * caption to the table's own closing tag. Returns `null` when no such caption
 * exists, which is a different failure from a table that omits a column — and
 * the assertions say which.
 *
 * A reading scoped to one table is what makes the two assertions below honest:
 * `ProjectView.tsx` renders bound commands **twice** — the accepted Profile,
 * and the proposal a rescan is offering — and a whole-file search for a column
 * name would pass on the accepted one while the proposal still hid it.
 */
function tableWithCaption(source, needle) {
  const caption = source.indexOf(needle);
  if (caption === -1) return null;
  const end = source.indexOf('</table>', caption);
  if (end === -1) return null;
  return source.slice(caption, end);
}

/**
 * **What a person is asked to review, before they accept it.**
 *
 * A Profile proposal is *the* review artifact for invariant 8, and accepting a
 * moved binding changes what every accepted Procedure naming it will execute at
 * the next Run (wording rule 18). ADR-0026 D-D settled the same question for the
 * CLI in exactly these words: what a human is accepting cannot be a detail they
 * have to ask for. The served page shows the **accepted** bindings whole and
 * shows the **proposed** ones with two of their four reviewed values missing —
 * so a person accepting a rescan from the page cannot see the environment it
 * would hand over, and cannot see the worker model it would put in a coding
 * agent's environment.
 */
test('a source-level reading: the proposed bindings show the environment a person would accept', () => {
  const source = read('apps/studio/src/views/ProjectView.tsx');
  const table = tableWithCaption(source, 'The proposed bindings');

  assert.ok(
    table !== null,
    'apps/studio/src/views/ProjectView.tsx declares no table captioned "The proposed ' +
      'bindings", so there is nothing showing what a rescan would record.',
  );
  assert.match(
    table,
    /env_allowlist/,
    'the proposed-bindings table reads no `env_allowlist`, so a person accepting a rescan from ' +
      'this page cannot see which of their own variables it would hand over to a command. The ' +
      'accepted-bindings table above it shows exactly that, and the two must agree about what a ' +
      'reviewer is owed.',
  );
});

test('a source-level reading: the proposed bindings show the worker model a person would accept, said as requested', () => {
  const source = read('apps/studio/src/views/ProjectView.tsx');
  const table = tableWithCaption(source, 'The proposed bindings');

  assert.ok(table !== null, 'apps/studio/src/views/ProjectView.tsx declares no proposal table.');
  assert.match(
    table,
    /worker_model/,
    'the proposed-bindings table reads no `worker_model`. Accepting a moved binding changes what ' +
      'every accepted Procedure naming it will execute at the next Run, and the model tier a Run ' +
      'would put in a coding agent’s environment is part of what a person is accepting.',
  );
  assert.match(
    table,
    /[Rr]equested/,
    'the proposed-bindings table names a worker model without saying it was **requested**. ' +
      'Wording rule 19: a surface says what was asked for and never what ran — Continuity is not ' +
      'the caller of that model and verifies nothing.',
  );
});

/**
 * **The owner's second ask, applied to the view the first pass did not reach.**
 *
 * _"ora sono presenti anche oggetti completati e fanno perdere il focus su
 * oggetti 'hot'"_ — completed objects sit among the live ones and take the
 * attention away from them. Increment 33 answered it for Cases and Runs. The
 * **Signals** view still renders every Signal at full height, in one list, and
 * a Signal that a Case was opened from is exactly the "completed object" that
 * ask is about: it has been answered, and what is still an ask is what a person
 * needs to see.
 *
 * The reading is the same shape as the one already made of Cases and Runs: two
 * groups derived by filtering, both named, and the answered group inside a
 * disclosure whose own label carries the count — so the page says what it is
 * holding back and offers all of it.
 */
test('a source-level reading: the Signals view holds answered Signals back, says how many, and offers them whole', () => {
  const source = read('apps/studio/src/views/SignalsView.tsx');
  const bindings = filterBindings(source);

  assert.ok(
    bindings.length >= 2,
    `apps/studio/src/views/SignalsView.tsx derives ${bindings.length} filtered group(s). A ` +
      'rendering that holds answered Signals back derives two: the ones still asking, and the ' +
      'ones a Case already answered.',
  );

  const answered = bindings.filter((name) => /answer|opened|addressed/i.test(name));
  assert.ok(
    answered.length >= 1,
    'apps/studio/src/views/SignalsView.tsx names no filtered group for the Signals a Case was ' +
      `opened from; its filtered bindings are ${bindings.join(', ')}.`,
  );
  assert.ok(
    bindings.some((name) => !answered.includes(name)),
    'apps/studio/src/views/SignalsView.tsx names only answered groups; the Signals still asking ' +
      'are not derived as their own group, so nothing is actually held back from them.',
  );

  const tags = disclosureTags(source);
  const naming = tags.filter((tag) => answered.some((name) => tag.includes(`${name}.length`)));
  assert.ok(
    naming.length >= 1,
    `apps/studio/src/views/SignalsView.tsx holds ${answered.join(', ')} back and no <Disclosure> ` +
      'label names how many: a view that hides something must say what it is hiding and offer ' +
      `the whole record. Its <Disclosure> labels are: ${tags.join(' | ') || '(none)'}.`,
  );
});

/**
 * **And "answered" is read off the record, never guessed from the Signal.**
 *
 * A Signal carries no field that says it was answered, and inventing one on a
 * rendering would be the page deciding something the record does not say. What
 * the record does say is on the **Case**: `signal_ids`, the Signals a person
 * opened it from. So the view must be handed the Cases and derive the group
 * from them — which is a reading a page may honestly make, because it is a
 * fact somebody recorded rather than a guess a rendering composed.
 */
test('a source-level reading: the Signals view derives "answered" from the Cases the record holds', () => {
  const view = read('apps/studio/src/views/SignalsView.tsx');
  const app = read('apps/studio/src/App.tsx');

  assert.match(
    view,
    /\bcases\b/,
    'apps/studio/src/views/SignalsView.tsx never names `cases`. A Signal carries no field saying ' +
      'it was answered; what says so is a Case naming it in `signal_ids`, so the view that holds ' +
      'answered Signals back has to be given the Cases.',
  );
  assert.match(
    view,
    /signal_ids/,
    'apps/studio/src/views/SignalsView.tsx never reads `signal_ids`. That is the recorded fact ' +
      'that makes a Signal answered — a person opened a Case from it — and a rendering may not ' +
      'derive "answered" from anything else.',
  );
  assert.match(
    app,
    /<SignalsView[^>]*[\s\S]*?cases=/,
    'apps/studio/src/App.tsx renders <SignalsView> without passing `cases`, so the view cannot ' +
      'know which Signals a Case already answered.',
  );
});

/**
 * **A Run says which Case it belongs to, and a reader can go there.**
 *
 * Every Run panel prints its Case id, and every Case panel prints the ids of
 * its Runs — both as text a person copies and searches for by hand. It is the
 * one relationship this page shows on nearly every panel and the only one it
 * cannot follow.
 *
 * The reading is deliberately in two halves, because a link needs both ends: an
 * anchor whose target is derived from the record's own id, and a panel carrying
 * that id so the anchor lands on something. A page with the anchor and no
 * target is a link that goes nowhere, which is worse than the text it replaced.
 */
test('a source-level reading: a Run names the Case it belongs to as a link a reader can follow', () => {
  const runs = read('apps/studio/src/views/RunsView.tsx');
  const cases = read('apps/studio/src/views/CasesView.tsx');

  const links = anchorTags(runs).filter((tag) => /case_id/.test(tag));
  assert.ok(
    links.length >= 1,
    'apps/studio/src/views/RunsView.tsx prints the Case id as text and renders no <a> whose ' +
      'target is derived from it, so a reader looking at a Run has to search for its Case by ' +
      `hand. Its anchors are: ${anchorTags(runs).join(' | ') || '(none)'}.`,
  );
  assert.match(
    cases,
    /id=\{[^}]*case_id[^}]*\}/,
    'apps/studio/src/views/CasesView.tsx gives no Case panel an id derived from `case_id`, so a ' +
      'link from a Run has nothing to land on. A link that goes nowhere is worse than the text ' +
      'it replaced.',
  );
});

/**
 * **And the same relationship read from the other end.**
 *
 * A Case names its Runs in `run_ids`, printed today as one comma-joined string.
 * Each is an id the record holds, so each can be its own link — and the Run
 * panels need ids for the same reason the Case panels do.
 */
test('a source-level reading: a Case names each of its Runs as a link a reader can follow', () => {
  const cases = read('apps/studio/src/views/CasesView.tsx');
  const runs = read('apps/studio/src/views/RunsView.tsx');

  assert.ok(
    !/run_ids\.join\(/.test(cases),
    'apps/studio/src/views/CasesView.tsx still renders `run_ids.join(...)`: one comma-joined ' +
      'string is a list a person reads and cannot follow. Each id the record holds can be its ' +
      'own link.',
  );
  assert.match(
    cases,
    /run_ids\.map\(/,
    'apps/studio/src/views/CasesView.tsx never maps over `run_ids`, so it renders nothing per ' +
      'Run and cannot link to one.',
  );
  assert.match(
    runs,
    /id=\{[^}]*run_id[^}]*\}/,
    'apps/studio/src/views/RunsView.tsx gives no Run panel an id derived from `run_id`, so a ' +
      'link from a Case has nothing to land on.',
  );
});

/**
 * **The third leg of the navigation triangle.**
 *
 * Increment 33's pass linked a Case and its Runs to one another, and left the
 * third relationship as text: a Case names the Signals it answers in
 * `signal_ids`, printed as one comma-joined string, and the Signals view gives
 * no Signal panel an id at all. On this record that is one Signal per increment
 * and a Case for each, and a reader who wants the ask behind a Case copies an
 * id and searches for it by hand.
 *
 * Read in two halves for the same reason the other two were: a link needs both
 * ends. A page with the anchor and no target is a link that goes nowhere, which
 * is worse than the text it replaced.
 */
test('a source-level reading: a Case names each Signal it answers as a link a reader can follow', () => {
  const cases = read('apps/studio/src/views/CasesView.tsx');
  const signals = read('apps/studio/src/views/SignalsView.tsx');

  assert.ok(
    !/signal_ids\.join\(/.test(cases),
    'apps/studio/src/views/CasesView.tsx still renders `signal_ids.join(...)`: one comma-joined ' +
      'string is a list a person reads and cannot follow. Each id the record holds can be its ' +
      'own link.',
  );
  assert.match(
    cases,
    /signal_ids\.map\(/,
    'apps/studio/src/views/CasesView.tsx never maps over `signal_ids`, so it renders nothing per ' +
      'Signal and cannot link to one.',
  );
  assert.match(
    signals,
    /id=\{[^}]*signal_id[^}]*\}/,
    'apps/studio/src/views/SignalsView.tsx gives no Signal panel an id derived from `signal_id`, ' +
      'so a link from a Case has nothing to land on.',
  );
});

/**
 * **And the same relationship read from the other end.**
 *
 * The Signals view already derives which Signals are answered, from the Cases
 * the record holds — it has the pairing in hand and prints none of it. A Signal
 * that a Case answers can name that Case as a link, and the Case panels already
 * carry the id such a link needs.
 */
test('a source-level reading: an answered Signal names the Case that answers it as a link a reader can follow', () => {
  const signals = read('apps/studio/src/views/SignalsView.tsx');
  const cases = read('apps/studio/src/views/CasesView.tsx');

  const links = anchorTags(signals).filter((tag) => /case_id/.test(tag));
  assert.ok(
    links.length >= 1,
    'apps/studio/src/views/SignalsView.tsx renders no <a> whose target is derived from a Case ' +
      'id, so a reader looking at an answered Signal has to search for the Case that answers it ' +
      `by hand. Its anchors are: ${anchorTags(signals).join(' | ') || '(none)'}.`,
  );
  assert.match(
    cases,
    /id=\{[^}]*case_id[^}]*\}/,
    'apps/studio/src/views/CasesView.tsx gives no Case panel an id derived from `case_id`, so a ' +
      'link from a Signal has nothing to land on.',
  );
});

/**
 * **The fourth leg, and the triangle becomes a square.**
 *
 * Three of the four relationships the record holds are already links a reader
 * can follow: a Run names its Case, a Case names each of its Runs, a Case names
 * each Signal it answers, and an answered Signal names the Case that answers it.
 * The one that is not is the shortest question a person asks of a Run — **which
 * ask is this Run answering?**
 *
 * The field is already there. `StudioRun.signal_id` is on the payload, always
 * populated because a Run's plan requires its Case's origin Signal, and rendered
 * nowhere: a reader who wants the ask behind a Run follows the Case link, finds
 * the Signal list, and follows that. The Signal panels already carry the anchor
 * such a link needs, so this is one rendering and no derivation.
 *
 * Read as one assertion rather than two, because both ends already exist: the
 * anchor is here, and the target was built in increment 38.
 */
test('a source-level reading: a Run names the ask it answers as a link a reader can follow', () => {
  const runs = read('apps/studio/src/views/RunsView.tsx');
  const signals = read('apps/studio/src/views/SignalsView.tsx');

  assert.match(
    runs,
    /signal_id/,
    'apps/studio/src/views/RunsView.tsx never reads `signal_id`, so a Run says nothing about the ' +
      'ask it answers even though the payload carries it on every Run.',
  );
  const links = anchorTags(runs).filter((tag) => /signal_id/.test(tag));
  assert.ok(
    links.length >= 1,
    'apps/studio/src/views/RunsView.tsx renders no <a> whose target is derived from `signal_id`, ' +
      'so a reader looking at a Run has to go through its Case to reach the ask it answers. Its ' +
      `anchors are: ${anchorTags(runs).join(' | ') || '(none)'}.`,
  );
  assert.match(
    signals,
    /id=\{[^}]*signal_id[^}]*\}/,
    'apps/studio/src/views/SignalsView.tsx gives no Signal panel an id derived from `signal_id`, ' +
      'so a link from a Run has nothing to land on.',
  );
});

/**
 * **A step says how long it took, and the Check that judged it says nothing.**
 *
 * `StudioCheck.duration_ms` has been on the payload since the snapshot existed
 * and the explanation records it for every Check a Run evaluated. No rendering
 * has ever read it, while `step.duration_ms` is rendered on every step panel as
 * "Took".
 *
 * The two answer different questions, which is why the second one is worth a
 * column: a publish step taking seconds beside a Check taking no measurable time
 * is the ordinary shape — the work was done, and the judging read what the work
 * left. A Check whose duration is unlike its neighbours is the one worth looking
 * at, and the page gives a reader no way to notice.
 *
 * **It is also the first worked instance of a bound this repository wrote down**
 * (ADR-0063 D-6). The payload proof says _every field the payload declares is
 * read by a rendering_, and it passes on `duration_ms` — not because a Check's
 * duration is rendered, but because a **step's** is and the two share a name.
 * That proof's own record says it catches a field no rendering names, that it
 * cannot prove a field is rendered meaningfully, and that a colliding name
 * passes. Closing one instance is how a stated bound stops being a paragraph.
 *
 * Read as three assertions over one file, because a column is three things: the
 * field is read, the header exists, and the value goes through the formatter the
 * neighbouring duration already uses rather than being printed raw.
 */
test('a source-level reading: the Checks table says how long each Check took', () => {
  const runs = read('apps/studio/src/views/RunsView.tsx');

  const reads = [...runs.matchAll(/\bcheck\.duration_ms\b/g)];
  assert.ok(
    reads.length >= 1,
    'apps/studio/src/views/RunsView.tsx never reads `check.duration_ms`, so a Check result says ' +
      'nothing about how long it took even though the payload carries it on every Check and the ' +
      'step beside it says exactly that.',
  );

  const headers = [...runs.matchAll(/<th scope="col">([^<]*)<\/th>/g)].map((match) => match[1]);
  assert.ok(
    headers.some((header) => /took|duration|how long/i.test(header)),
    'apps/studio/src/views/RunsView.tsx renders no column header for a Check’s duration, so the ' +
      `value would arrive in a cell nobody can name. Its headers are: ${headers.join(' | ')}.`,
  );

  assert.match(
    runs,
    /duration\(\s*check\.duration_ms\s*\)/,
    'apps/studio/src/views/RunsView.tsx prints a Check’s duration without the `duration()` helper ' +
      'the step panel already uses for `step.duration_ms`, so the same fact would be formatted two ' +
      'ways on one page.',
  );
});

/**
 * **The completion condition a Check decided is a link a reader can follow.**
 *
 * A Run's Checks table has a **Conditions** column, and it renders the condition
 * ids a Check decided as plain text. The statement those ids stand for lives in
 * the Case, in its own completion-conditions table, so a reader who wants to know
 * what a Check actually decided has to leave the Run, find the Case, open its
 * disclosure and read down a column.
 *
 * **It is the last unlinked pairing on this page**, and the reason is mechanical
 * rather than considered: a Run names its Case, a Case names its Runs, a Case
 * names the Signals it answers, a Signal names the Case that answers it, and a
 * Run names the ask it answers — five links, each earned by its own Case above.
 * The Conditions column stayed plain because nothing in the Case carried an id
 * for a link to land on.
 *
 * Read as two assertions over two files, because a link is two things: something
 * to land on, and something that points at it. The anchor must carry **both** the
 * Case id and the condition id — a condition id is unique only inside its Case,
 * and this record already holds thirty-eight Cases declaring `adr-present`, so an anchor
 * keyed on the condition alone would send a reader to whichever rendered first.
 */
test('a source-level reading: the completion condition a Check decided is a link a reader can follow', () => {
  const cases = read('apps/studio/src/views/CasesView.tsx');

  assert.match(
    cases,
    /id=\{[^}]*case_id[^}]*condition\.id[^}]*\}/,
    'apps/studio/src/views/CasesView.tsx gives no completion-condition row an id built from both ' +
      'the Case id and the condition id, so a link from a Check has nothing to land on — and an ' +
      'anchor keyed on the condition alone would collide, because this record already holds ' +
      'thirty-eight Cases declaring `adr-present`.',
  );

  const runs = read('apps/studio/src/views/RunsView.tsx');

  assert.doesNotMatch(
    runs,
    /\{check\.completion_condition_ids\.join\(/,
    'apps/studio/src/views/RunsView.tsx still joins a Check’s `completion_condition_ids` into one ' +
      'string, so each id renders as plain text a reader cannot follow.',
  );

  assert.match(
    runs,
    /check\.completion_condition_ids\.map\(/,
    'apps/studio/src/views/RunsView.tsx never maps over a Check’s `completion_condition_ids`, so ' +
      'no individual condition can be rendered as its own link.',
  );

  assert.match(
    runs,
    /<a href=\{`#condition-\$\{run\.case_id\}/,
    'apps/studio/src/views/RunsView.tsx renders no anchor to a condition row keyed by the Run’s ' +
      'own Case, so a Check still says which condition it decided without saying what that ' +
      'condition asks.',
  );
});

/**
 * **A Decision id is a link exactly where the record can show the Decision.**
 *
 * A Case's Decisions disclosure prints its `decision_ids` as one joined string,
 * and the note beside them already says the honest thing: a Decision is shown in
 * full below **when a Run of this Case cited it**. So some of those ids have a
 * destination on this page and some do not, and today they all read the same.
 *
 * **The judgment is the point, and it is why this is not increment 41's slice
 * repeated.** That one turned a plain column into links because every id had a
 * row waiting for it. Here the answer is *some of them*: a link on exactly the
 * ids the record can show, plain text on the rest. A page that linked all of
 * them would send a reader to nothing and call it navigation.
 *
 * Read as four assertions over one file, because a link is three things — one to
 * land on, one that points at it, and the decision of which ids get one. **The
 * anchor carries the Case id as well as the Decision id**: it names *where the
 * Decision is shown*, not the Decision, and the same Decision may be shown under
 * more than one Case's disclosure when another Case's Run cited it. A reader
 * should land on the copy in the Case they are reading.
 *
 * A link is navigation and never a claim. The Decisions disclosure keeps exactly
 * the ids it renders today, in the same order, reading the same words. Only what
 * a reader can do with them moves.
 */
test('a source-level reading: a Decision id is a link exactly where the record can show the Decision', () => {
  const cases = read('apps/studio/src/views/CasesView.tsx');

  assert.doesNotMatch(
    cases,
    /\{entry\.decision_ids\.join\(/,
    'apps/studio/src/views/CasesView.tsx still joins a Case’s `decision_ids` into one string, so ' +
      'no id can be followed to the Decision shown below it.',
  );

  assert.match(
    cases,
    /entry\.decision_ids\.map\(/,
    'apps/studio/src/views/CasesView.tsx never maps over a Case’s `decision_ids`, so no individual ' +
      'id can be rendered as its own link.',
  );

  assert.match(
    cases,
    /id=\{`decision-\$\{entry\.case_id\}/,
    'apps/studio/src/views/CasesView.tsx gives no rendered Decision panel an id built from the ' +
      'Case it is shown under, so a link from the id list has nothing to land on — and an anchor ' +
      'keyed on the Decision alone would name the Decision rather than where it is shown.',
  );

  assert.match(
    cases,
    /entry\.decisions\.some\(/,
    'apps/studio/src/views/CasesView.tsx decides nothing per id: without asking whether this ' +
      'Case’s own rendered Decisions carry that id, every id would become a link and the ones the ' +
      'record cannot show would land nowhere.',
  );
});

/**
 * **Increment 43's slice: the two listings the previous slice did not reach.**
 *
 * A link is a claim that the record can show the thing. The Decision ids on
 * this view already link exactly where the rendered record carries the
 * Decision; the Signal ids and Run ids five lines up link unconditionally,
 * while the payload drops a Signal with no inspection beside it and a Run with
 * no explanation, on its own stated rule — so the page can render a link to an
 * anchor that is not on it. Link where the listing carries the id; render
 * plain text where it does not.
 *
 * Red at the revision this slice's Case opened against, which is the
 * fail-first shape: the two membership questions below appear nowhere in the
 * view, so every id is a link today.
 */
test('a source-level reading: a Signal id and a Run id are links exactly where the record can show them', () => {
  const cases = read('apps/studio/src/views/CasesView.tsx');

  assert.match(
    cases,
    /signal_ids\.map\(/,
    'apps/studio/src/views/CasesView.tsx no longer maps over `signal_ids`, so it renders ' +
      'nothing per Signal and cannot link to one.',
  );
  assert.match(
    cases,
    /run_ids\.map\(/,
    'apps/studio/src/views/CasesView.tsx no longer maps over `run_ids`, so it renders nothing ' +
      'per Run and cannot link to one.',
  );
  assert.match(
    cases,
    /signals\.some\(/,
    'apps/studio/src/views/CasesView.tsx decides nothing per Signal id: without asking whether ' +
      'the rendered Signal listing carries that id, every id becomes a link and the ones the ' +
      'record cannot show land nowhere.',
  );
  assert.match(
    cases,
    /runs\.some\(/,
    'apps/studio/src/views/CasesView.tsx decides nothing per Run id: without asking whether ' +
      'the rendered Run listing carries that id, every id becomes a link and the ones the ' +
      'record cannot show land nowhere.',
  );
});
