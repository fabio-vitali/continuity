import {
  FORBIDDEN_CONTROL_LABELS,
  findForbiddenClaims,
  OPENING_CONTROL_LABEL,
  RECORDING_CONTROL_LABEL,
  RUN_START_CONTROL_LABEL,
  SIGNAL_CONTROL_LABEL,
  STUDIO_WORDING_RULES,
  type StudioSurface,
} from '@continuity/contracts/runtime';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import App from '../src/App';
import { when } from '../src/lib/format';
import {
  FILE_SURFACE_STATEMENT,
  SERVED_SURFACE_CAN,
  SERVED_SURFACE_CANNOT,
} from '@continuity/contracts/studio-capability';
import {
  acceptedBriefSnapshot,
  awaitingAcceptanceSnapshot,
  carriedCommitsPublishSnapshot,
  confirmedPublishSnapshot,
  delegatedRunSnapshot,
  driftedProfileSnapshot,
  failedVerificationSnapshot,
  heldRunLockSnapshot,
  intendedProcedureSnapshot,
  intendedPublishingProcedureSnapshot,
  interruptedRunSnapshot,
  pendingRunSnapshot,
  proposalsAwaitingSnapshot,
  resumableInterruptedRunSnapshot,
  resumedRunSnapshot,
  signalEnvelopeAwaitingSnapshot,
  snapshotWithLedgerCounts,
  supersededGrantPublishSnapshot,
  twoLifecyclesSnapshot,
  unconfirmedPublishSnapshot,
} from './runtime-snapshots';

/**
 * The wording rules, asserted over **rendered output** rather than over source
 * (ADR-0031 D-G, D-M) — because rendered output is where they are facts. Every
 * snapshot below was produced by the runtime; none was written by hand.
 *
 * These cover what this repository's own ledger cannot produce. The rules this
 * repository's records *can* exercise are asserted again in the end-to-end
 * suite, over a page generated from the real `.continuity/`.
 *
 * The **surface** document is the one hand-written input, and it is not a
 * record: it is how the page was reached, which in a component test is whatever
 * the test is about. `FILE` is what `continuity studio` writes; `SERVED` is what
 * the server sends, with the CSRF token the one form echoes.
 */

const FILE: StudioSurface = {
  mode: 'file',
  mode_note:
    'This page is a file Continuity wrote at the moment named above. Nothing is listening.',
};

const SERVED: StudioSurface = {
  mode: 'served',
  mode_note:
    'This page was produced by a server Continuity is running in a terminal you can see. Nothing ' +
    'here is live: the only thing that produces a newer page is a navigation you cause.',
  csrf_token: 'c'.repeat(64),
  actor: 'human:the-operator',
};

function renderPage(
  snapshot: Awaited<ReturnType<typeof delegatedRunSnapshot>>,
  surface: StudioSurface = FILE,
) {
  const view = render(<App snapshot={snapshot} surface={surface} />);
  return { view, text: () => view.container.textContent ?? '' };
}

type Snapshot = Awaited<ReturnType<typeof delegatedRunSnapshot>>;

/**
 * The same runtime-produced document with some diagnostics members replaced.
 *
 * This is not a hand-authored input and the distinction matters (ADR-0031 D-M):
 * every record here is still the runtime's, and what is changed is one value, so
 * that an assertion can tell **"the page prints this number"** from **"the page
 * prints a number"**. A rendering that ignored the payload passes the first and
 * fails this.
 */
function withDiagnostics(
  snapshot: Snapshot,
  diagnostics: Partial<Snapshot['runs'][number]['diagnostics']>,
): Snapshot {
  return {
    ...snapshot,
    runs: snapshot.runs.map((run) => ({
      ...run,
      diagnostics: { ...run.diagnostics, ...diagnostics },
    })),
  };
}

/** The same document with every Proof reference's recorded `sanitized` replaced. */
function withSanitizedProof(snapshot: Snapshot, sanitized: boolean): Snapshot {
  return {
    ...snapshot,
    runs: snapshot.runs.map((run) => ({
      ...run,
      checks: run.checks.map((check) => ({
        ...check,
        proof: check.proof.map((entry) => ({ ...entry, sanitized })),
      })),
    })),
  };
}

describe('rule 1 — two fields stay two', () => {
  it('renders execution and verification as two named states, never as one word', async () => {
    const { text } = renderPage(await failedVerificationSnapshot());
    expect(text()).toContain('execution:');
    expect(text()).toContain('verification:');
    expect(text()).toContain('Two facts, and they stay two');
  });
});

describe('rule 4 — an open Case with a failed Run is not a failed Case', () => {
  it('shows the Case as open and puts "failed" on the Run and a named Check', async () => {
    const snapshot = await failedVerificationSnapshot();
    renderPage(snapshot);

    const cases = screen.getByRole('region', { name: 'Cases' });
    expect(within(cases).getByText('lifecycle:').parentElement?.textContent).toContain('open');
    expect(within(cases).queryByText(/lifecycle:\s*failed/)).toBeNull();

    const runs = screen.getByRole('region', { name: 'Runs' });
    expect(within(runs).getByText('verification:').parentElement?.textContent).toContain('failed');
    expect(within(runs).getAllByText(/official\.declared-test-passes/).length).toBeGreaterThan(0);
  });

  it('names the Run the attention came from, as a reason and not a state', async () => {
    const snapshot = await failedVerificationSnapshot();
    const { text } = renderPage(snapshot);
    expect(text()).toContain('needs your judgment');
    expect(text()).toContain('This is a reason, not a Case state');
    expect(text()).toContain(snapshot.runs[0]?.run_id ?? 'no run');
  });
});

describe('rule 5 — execution success is never verification', () => {
  it('gives a command step no success colour and no checkmark', async () => {
    const { view, text } = renderPage(await delegatedRunSnapshot());
    expect(text()).not.toContain('✓');
    expect(view.container.querySelectorAll('.chip--positive[data-verdict]')).toHaveLength(0);
    expect(text()).toContain('Whether it exited zero is an observation');
  });
});

describe('rule 6 — a publish step renders three rows, never one', () => {
  it('renders intent, act and observed, and reads unconfirmed when nothing came back', async () => {
    const snapshot = await unconfirmedPublishSnapshot();
    const { view, text } = renderPage(snapshot);

    const rows = view.container.querySelectorAll('.three-rows > div');
    expect(rows.length).toBe(3);
    expect([...rows].map((row) => row.firstElementChild?.textContent)).toEqual([
      'intent',
      'act',
      'observed',
    ]);
    expect(text()).toContain('The provider did not confirm it');
    expect(text()).toContain('Continuity may not merge and did not');
    expect(text()).toContain('No human review is recorded');
    // The grant is not spent by an attempt: only an observation spends it.
    expect(text()).toContain('publish grant: standing');
  });

  it('reads spent, and says which Run spent it, when the provider confirmed', async () => {
    const snapshot = await confirmedPublishSnapshot();
    const { text } = renderPage(snapshot);
    expect(text()).toContain('publish grant: spent');
    expect(snapshot.cases[0]?.publish_grant?.spent_by_run_id).toBe(snapshot.runs[0]?.run_id);
    expect(text()).toContain('A push exiting 0 is a claim');
  });
});

/**
 * Rule 17 — the page says how much of what a person is being asked to review was
 * actually verified, and never predicts what a provider will show (ADR-0036 D-F).
 * It is a **note beside the three rows**, and rule 6's three stay three.
 */
describe('rule 17 — a published candidate says how much of it was verified', () => {
  it('names the commits that came along, and that no Check judged them', async () => {
    const snapshot = await carriedCommitsPublishSnapshot();
    const { view, text } = renderPage(snapshot);

    // Still three rows: the sentence is a note, not a fourth fact.
    expect(view.container.querySelectorAll('.three-rows > div').length).toBe(3);
    expect(text()).toContain('2 commits already in this repository travel');
    expect(text()).toContain('no Check here judged any of them');
    // The limit, and no claim about the provider's own page.
    expect(text()).toContain('it may show more than this');
    expect(text()).not.toMatch(/only the verified change|out of date|needs rebase|in sync/i);
    // What a person may do, phrased as what they may do.
    expect(text()).toContain('before you start a Run');
  });

  it('says nothing travelled when the base branch already held the base revision', async () => {
    const { text } = renderPage(await confirmedPublishSnapshot());
    expect(text()).toContain('already contains it');
    expect(text()).toContain('exactly one commit');
    expect(text()).not.toMatch(/\d+ commits already in this repository/);
  });
});

/**
 * **Rule 7, amended — a published branch is a permanent fact on somebody else's
 * server, and the page says so** (ADR-0063 D-2, D-11).
 *
 * **Every `external-publication` effect this repository's record holds carries
 * `reversible: false`** — one per real push and pull request. The claim is the
 * biconditional and not a count: a count in a comment is the copy this increment
 * exists to stop carrying, and this increment's own delegated Run moved it.
 * Until this increment the page rendered a published candidate's three facts and
 * never said the effect could not be undone; neither did the CLI, which reaches
 * `effects` at all. It is the third shape after increment 38's dropped fact and
 * increment 39's invented claim: **the record holds it, both contracts carry it,
 * and nothing says it.**
 *
 * It crosses as a **sentence composed in core** and never as a boolean, and it
 * is a **note beside the three rows** — rule 6 says three, and it stays three,
 * which is the discipline `base_note` already follows for rule 17.
 */
describe('rule 7, amended — a published candidate says the effect cannot be undone', () => {
  it('says the record marks it irreversible, in both modes, and keeps three rows', async () => {
    const snapshot = await confirmedPublishSnapshot();
    for (const surface of [FILE, SERVED]) {
      const { view, text } = renderPage(snapshot, surface);
      expect(view.container.querySelectorAll('.three-rows > div').length).toBe(3);
      expect(text()).toContain('The record marks this effect irreversible');
      expect(text()).toContain('Continuity does not delete a branch it published');
      expect(text()).toContain('undoing it is the owner’s');
      view.unmount();
    }
  });

  it('says the record marks it reversible where the step published nothing', async () => {
    const snapshot = await unconfirmedPublishSnapshot();
    for (const surface of [FILE, SERVED]) {
      const { view, text } = renderPage(snapshot, surface);
      expect(text()).toContain('The record marks this effect reversible');
      expect(text()).not.toContain('The record marks this effect irreversible');
      view.unmount();
    }
  });

  /**
   * And it says nothing about what the provider holds, in either direction.
   * A push that exited 0 and was never read back leaves the branch's existence
   * genuinely unknown — that is the unsettled state a Run fails closed on — so
   * the reversible sentence is a statement about **this record** and refuses to
   * become one about a server.
   */
  it('never turns the record’s own flag into a claim about the provider', async () => {
    const { text } = renderPage(await unconfirmedPublishSnapshot());
    expect(text()).toContain('a statement about this record and not about the provider');
    expect(text()).not.toMatch(/nothing (is|was) on the provider|no branch exists|was not pushed/i);
  });

  /**
   * **The property that makes the sentence necessary rather than convenient**
   * (ADR-0063 D-2): it is not derivable from anything else the payload carries.
   * The confirmation sentence answers a question about the **Case's latest
   * grant**; the reversibility sentence answers one about **this step's own
   * recorded effect**. Accept the Case again after the publishing Run and the
   * first goes unconfirmed while the second does not move — the branch is
   * exactly where it was.
   *
   * **This read the boolean beside the sentence until ADR-0065 D-9**, and that
   * boolean was the only reason the payload proof passed over a field no
   * rendering read. It reads the sentence now, and asserts that the sentence the
   * payload composed is the sentence the reader sees — a **relation**, where the
   * boolean was a fact nothing rendered.
   */
  it('reads unconfirmed when the grant has gone, and the branch has not moved', async () => {
    const snapshot = await supersededGrantPublishSnapshot();
    const publishStep = snapshot.runs[0]?.steps.find((step) => step.publish !== null);
    // The grant resolves against the Case's latest Decision, and that one
    // granted nothing — so the payload carries no grant at all, and the Run's
    // publish facts read unconfirmed.
    expect(snapshot.cases[0]?.publish_grant).toBeNull();
    const note = publishStep?.publish?.confirmation_note ?? '';
    expect(note).toContain('The provider did not confirm it');

    const { text } = renderPage(snapshot);
    expect(text()).toContain(note);
    expect(text()).toContain('The record marks this effect irreversible');
  });
});

/**
 * **The observability contract's three planes, visible on a surface for the
 * first time** (ADR-0063 D-2).
 *
 * The contract has kept required product truth, operational telemetry, and
 * explanation/diagnostics distinct since Stage 0, and no increment had made the
 * distinction readable. Two of the five diagnostics counts were rendered; the
 * telemetry plane's own number and the rendering's own truncation were carried
 * and never read. A Proof reference said whether it was truncated and not
 * whether it was sanitized, three characters away on the same line.
 *
 * Each assertion below renders the real value **and** an altered one, because
 * "the number appears" is satisfied by a constant and "the number follows the
 * field" is not. The altered snapshot is a runtime-produced document with one
 * member replaced — the inputs are still the runtime's.
 */
describe('increment 40 — the three planes, and what a Proof reference says about itself', () => {
  it('names the telemetry plane’s own count and the rendering’s own truncation', async () => {
    const snapshot = await delegatedRunSnapshot();
    const { text } = renderPage(snapshot);
    expect(text()).toContain('Required truth:');
    expect(text()).toContain('Optional telemetry retained:');
    expect(text()).toContain('Records shown truncated:');

    const altered = withDiagnostics(snapshot, {
      optional_telemetry_record_count: 7,
      truncated_record_count: 3,
    });
    const second = renderPage(altered);
    expect(second.text()).toContain('Optional telemetry retained: 7');
    expect(second.text()).toContain('Records shown truncated: 3');
  });

  it('says of each Proof whether it was sanitized, and follows the record either way', async () => {
    const snapshot = await delegatedRunSnapshot();
    const proof = snapshot.runs.flatMap((run) => run.checks.flatMap((check) => check.proof));
    expect(proof.length, 'this walk records no Proof reference').toBeGreaterThan(0);
    expect(proof.every((entry) => entry.sanitized === false)).toBe(true);

    expect(renderPage(snapshot).text()).toContain('not sanitized');
    expect(renderPage(withSanitizedProof(snapshot, true)).text()).toMatch(
      /· sanitized|·\s*sanitized/,
    );
    expect(renderPage(withSanitizedProof(snapshot, true)).text()).not.toContain('not sanitized');
  });

  /**
   * **Rule 10's own subject, one field over** (ADR-0063 D-4). The sentence about
   * presentation was hand-written in the Runs view while the fact travelled
   * beside it unread. Replacing the payload's sentence changes the page, which
   * is the whole property: the prose is made of the fact.
   */
  it('renders the presentation sentence the payload carries, and composes none of its own', async () => {
    const snapshot = await delegatedRunSnapshot();
    const carried = snapshot.runs[0]?.diagnostics.presentation_note ?? '';
    expect(carried).toContain('Presentation never changes what was recorded');
    expect(renderPage(snapshot).text()).toContain(carried);

    const altered = withDiagnostics(snapshot, {
      presentation_note: 'A sentence only this assertion wrote.',
    });
    const second = renderPage(altered);
    expect(second.text()).toContain('A sentence only this assertion wrote.');
    expect(second.text()).not.toContain('Presentation never changes what was recorded');
  });
});

describe('rule 8 — a delegated step carries its isolation sentence whole', () => {
  it('says workspace isolation and not a security boundary, never "isolated"', async () => {
    const { text } = renderPage(await delegatedRunSnapshot());
    expect(text()).toContain('workspace isolation, and not a security boundary');
    expect(text()).toContain('standalone clone');
    expect(text()).not.toMatch(/\bsandboxed\b/i);
    expect(text()).toContain('never the worker’s account of its own work');
  });
});

describe('rule 3 — the source revision is shown as recorded, and not compared', () => {
  it('never prints a drift comparison', async () => {
    const { text } = renderPage(await delegatedRunSnapshot());
    expect(text()).toContain('is not compared with the tree as it is now');
    expect(text()).not.toContain('current tree differs');
  });
});

describe('D-H — the page proposes, and the person acts', () => {
  it('prints a fresh-attempt line for an interrupted Run, complete and runnable', async () => {
    const snapshot = await interruptedRunSnapshot();
    const run = snapshot.runs[0];
    expect(run?.execution).toBe('interrupted');

    const { text } = renderPage(snapshot);
    expect(text()).toContain(
      `continuity run start --case ${run?.case_id} --procedure ${run?.procedure.id}@${run?.procedure.version}`,
    );
    expect(text()).toContain('Type it at a terminal. Nothing on this page can run it.');
  });

  it('has no button, no form, and no control that records anything, in file mode', async () => {
    const { view } = renderPage(await awaitingAcceptanceSnapshot());
    expect(view.container.querySelectorAll('form')).toHaveLength(0);
    expect(view.container.querySelectorAll('button')).toHaveLength(0);
    expect(view.container.querySelectorAll('input, select, textarea')).toHaveLength(0);
  });

  it('prints the acceptance line instead, even though the act is one a surface could perform', async () => {
    const snapshot = await awaitingAcceptanceSnapshot();
    const { text } = renderPage(snapshot, FILE);
    expect(snapshot.cases[0]?.next_command?.act).toBe('case-acceptance');
    expect(text()).toContain(`continuity case accept ${snapshot.cases[0]?.case_id}`);
    expect(text()).toContain('Type it at a terminal. Nothing on this page can run it.');
  });
});

describe('rule 13 — a control names the act it records, never the judgment it represents', () => {
  it('offers exactly one control, and it reads "Record this Decision"', async () => {
    const { view } = renderPage(await awaitingAcceptanceSnapshot(), SERVED);

    const forms = view.container.querySelectorAll('form');
    expect(forms).toHaveLength(1);
    // No control at all until a reason is chosen: recording a Decision without
    // naming why is not something this product does.
    expect(view.container.querySelectorAll('button')).toHaveLength(0);

    await userEvent.click(screen.getByRole('radio', { name: /outcome-agreed/ }));

    const button = screen.getByRole('button');
    expect(button.textContent).toBe(RECORDING_CONTROL_LABEL);
    for (const label of FORBIDDEN_CONTROL_LABELS) {
      expect(button.textContent?.toLowerCase()).not.toContain(label);
    }
  });

  it('offers all four reasons in the product’s own words, with none pre-selected', async () => {
    const snapshot = await awaitingAcceptanceSnapshot();
    const { text } = renderPage(snapshot, SERVED);

    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(4);
    expect(radios.map((radio) => (radio as HTMLInputElement).value)).toEqual(
      snapshot.snapshot.decision_reasons.map((reason) => reason.code),
    );
    expect(radios.every((radio) => !(radio as HTMLInputElement).checked)).toBe(true);
    for (const reason of snapshot.snapshot.decision_reasons) {
      expect(text()).toContain(reason.meaning);
    }
  });

  it('shows the target: the id verbatim, the outcome, and every condition, open', async () => {
    const snapshot = await awaitingAcceptanceSnapshot();
    const entry = snapshot.cases[0];
    const { view, text } = renderPage(snapshot, SERVED);

    expect(text()).toContain(entry?.case_id ?? 'no case');
    expect(text()).toContain(entry?.intended_outcome ?? 'no outcome');
    // The conditions are on the screen when the choice is made, not behind a
    // disclosure a person would have to think to open.
    expect(view.container.querySelector('details[open]')).not.toBeNull();
    for (const condition of entry?.completion_conditions ?? []) {
      expect(text()).toContain(condition.statement);
    }
  });

  it('carries a recorded string through the form without breaking it', async () => {
    const snapshot = await awaitingAcceptanceSnapshot();
    const { view } = renderPage(snapshot, SERVED);

    const caseField = view.container.querySelector('input[name="case_id"]') as HTMLInputElement;
    expect(caseField.value).toBe(snapshot.cases[0]?.case_id);
    // The title is a recorded string carrying both escaping traps this seam has
    // already produced once. It renders as text, and nothing it contains
    // becomes markup.
    expect(snapshot.cases[0]?.title).toContain('</script>');
    expect(view.container.querySelectorAll('img')).toHaveLength(0);
    expect(view.container.textContent).toContain('$&');
  });

  it('posts natively: the form has an action and a method, and the bundle calls nothing', async () => {
    const { view } = renderPage(await awaitingAcceptanceSnapshot(), SERVED);
    const form = view.container.querySelector('form') as HTMLFormElement;

    expect(form.getAttribute('method')).toBe('post');
    expect(form.getAttribute('action')).toBe('/decision/case-acceptance');
    expect(
      (view.container.querySelector('input[name="csrf_token"]') as HTMLInputElement).value,
    ).toBe(SERVED.csrf_token);
    // Rule 12 again, where it matters most: beside the thing a person presses.
    expect(view.container.textContent).toContain('human:the-operator');
    expect(view.container.textContent).toContain(
      'a display claim Continuity does not authenticate',
    );
  });

  it('renders a refusal beside the Case it refused, associated with the field at fault', async () => {
    const snapshot = await awaitingAcceptanceSnapshot();
    const caseId = snapshot.cases[0]?.case_id ?? '';
    const { view } = renderPage(snapshot, {
      ...SERVED,
      refusal: {
        case_id: caseId,
        proposal_ref: null,
        field: 'reason_code',
        message: 'Unknown Decision reason code "looks-good".',
      },
    });

    const error = screen.getByRole('alert');
    expect(error.textContent).toContain('looks-good');
    // Reachable, and the field it belongs to says so.
    expect(error.getAttribute('tabindex')).toBe('-1');
    const fieldset = view.container.querySelector('fieldset') as HTMLFieldSetElement;
    expect(fieldset.getAttribute('aria-describedby')).toBe(error.id);
    expect(fieldset.getAttribute('aria-invalid')).toBe('true');
    // And no dialog, no modal: the refusal is in place, beside its Case.
    expect(view.container.querySelectorAll('dialog, [role="dialog"]')).toHaveLength(0);
  });
});

describe('rule 14 — an act this surface cannot perform is printed, not offered', () => {
  /**
   * Amended in increment 34 (ADR-0057 D-C): until then this asserted that a
   * Run start stays a printed line on every surface. Run start entered on its
   * fired trigger, so the fresh attempt the record proposes whole — and whose
   * plan performs no provider write — is now offered, by a control that reads
   * the write it performs; what rule 14 keeps printed is the rest, asserted
   * beside it.
   */
  it('offers the fresh attempt the record proposes, echoing only the act’s identity', async () => {
    const snapshot = await interruptedRunSnapshot();
    const { view, text } = renderPage(snapshot, SERVED);

    const forms = [...view.container.querySelectorAll('form')];
    expect(forms.length).toBeGreaterThan(0);
    for (const form of forms) {
      expect(form.getAttribute('action')).toBe('/run/start');
      // The allowlist, visible in the page's own fields: the identity, the
      // CSRF echo, and nothing else — no actor, no Procedure choice, no
      // reason code, no field that could grant or spend anything.
      const names = [...form.querySelectorAll('input')].map((input) => input.getAttribute('name'));
      expect(names.toSorted()).toEqual(['case_id', 'csrf_token', 'procedure_ref', 'resume_run_id']);
      // The fourth label gains the assertion the other three have had since
      // their own increments (ADR-0064 D-5.1). Until then it was a constant
      // with **no reader anywhere in this repository** sitting beside a
      // hand-written copy of its value.
      const control = form.querySelector('button');
      expect(control?.textContent).toBe(RUN_START_CONTROL_LABEL);
      for (const forbidden of FORBIDDEN_CONTROL_LABELS) {
        expect(control?.textContent?.toLowerCase()).not.toBe(forbidden);
      }
    }
    expect(text()).toContain('nothing here grants anything');
  });

  it('never turns an incomplete line into a control, whatever else is true of it', async () => {
    const snapshot = await delegatedRunSnapshot();
    const { view } = renderPage(snapshot, SERVED);

    for (const entry of snapshot.cases) {
      if (entry.next_command && !entry.next_command.complete) {
        expect(entry.next_command.act).toBeNull();
      }
    }
    expect(view.container.querySelectorAll('form')).toHaveLength(0);
  });
});

/**
 * Increment 37 (ADR-0060 D-F): a Case's intended Procedure is **shown whole**
 * where the choice is made, and rule 14's printed line survives exactly where
 * the record still does not name the act whole.
 */
describe('rule 13, amended — a Case’s intended Procedure is shown whole where the choice is made', () => {
  it('shows the id, the version, the acceptance and every step, in both panels', async () => {
    const snapshot = await intendedProcedureSnapshot();
    const { text } = renderPage(snapshot, SERVED);

    // The Case's own panel, and the committed proposal awaiting opening:
    // opening copies the intention into the ledger, so the panel whose caption
    // promises what opening copies shows it too.
    expect(snapshot.cases[0]?.intended_procedure?.id).toBe('official.verify-declared-test');
    expect(snapshot.proposals.cases[0]?.intended_procedure?.id).toBe(
      'official.verify-declared-test',
    );
    expect(text()).toContain('The intended Procedure’s own steps, whole');
    expect(text()).toContain('run-declared-test');
    expect(text()).toContain('evaluate-declared-test');
    // The register: an intention, and never a binding.
    expect(text()).toContain('an intention its author wrote down');
    expect(text()).toContain('never a binding');
  });

  it('offers the first Run, with the identity the record proposed and nothing else', async () => {
    const snapshot = await intendedProcedureSnapshot();
    const { view } = renderPage(snapshot, SERVED);

    const line = snapshot.cases[0]?.next_command;
    expect(line?.act).toBe('run-start');
    expect(line?.complete).toBe(true);

    const forms = [...view.container.querySelectorAll('form[action="/run/start"]')];
    expect(forms).toHaveLength(1);
    const names = [...(forms[0]?.querySelectorAll('input') ?? [])].map((input) =>
      input.getAttribute('name'),
    );
    expect(names.toSorted()).toEqual(['case_id', 'csrf_token', 'procedure_ref', 'resume_run_id']);
    expect(forms[0]?.querySelector('button')?.textContent).toBe(RUN_START_CONTROL_LABEL);
  });

  it('says accepting grants no publish where the intended Procedure publishes, and offers nothing', async () => {
    const snapshot = await intendedPublishingProcedureSnapshot();
    const { view, text } = renderPage(snapshot, SERVED);

    expect(snapshot.cases[0]?.intended_procedure?.publishes).toBe(true);
    expect(snapshot.cases[0]?.next_command?.act).toBeNull();
    expect(snapshot.cases[0]?.next_command?.complete).toBe(false);
    // The sentence rule 13 makes load-bearing.
    expect(text()).toContain('Accepting this Case grants no publish');
    expect(text()).toContain('`case accept --may-publish` at a terminal');
    // …and no control was rendered for it.
    expect(view.container.querySelectorAll('form[action="/run/start"]')).toHaveLength(0);
  });

  it('makes none of rule 11’s forbidden claims while saying all of that', async () => {
    const { view } = renderPage(await intendedPublishingProcedureSnapshot(), SERVED);
    expect(findForbiddenClaims(view.container.textContent ?? '')).toEqual([]);
  });
});

describe('rule 10, amended — the page says which mode it is', () => {
  it('says "file" and names the command that refreshes it', async () => {
    const { text } = renderPage(await delegatedRunSnapshot(), FILE);
    expect(text()).toContain('Nothing is listening');
    expect(text()).toContain('continuity studio');
    // A relation, not a copy: this was the one branch of the pair asserted
    // against a literal of this test's own, ten lines above the two that read
    // the constant (ADR-0064 D-5.4).
    expect(text()).toContain(FILE_SURFACE_STATEMENT);
  });

  // The three refusals are one constant now (ADR-0041 D-G), asserted against it
  // rather than against a literal of this test's own: the page and the CLI
  // banner had drifted by one word, and each variant was pinned by its own test.
  it('says "served", says nothing is live, and names what it may never do', async () => {
    const { text } = renderPage(await delegatedRunSnapshot(), SERVED);
    expect(text()).toContain('the only thing that produces a newer page is a navigation you cause');
    expect(text()).toContain(SERVED_SURFACE_CAN);
    expect(text()).toContain(SERVED_SURFACE_CANNOT);
  });

  it('states how many things await a person, on both surfaces', async () => {
    const snapshot = await awaitingAcceptanceSnapshot();
    expect(snapshot.snapshot.awaiting_count).toBeGreaterThan(0);

    for (const surface of [FILE, SERVED]) {
      const { text } = renderPage(snapshot, surface);
      expect(text()).toContain(`${snapshot.snapshot.awaiting_count} thing`);
      expect(text()).toContain('await');
    }
  });

  /**
   * ADR-0043 D-D, and the matrix's "rendering" row. The masthead states a count
   * and labels it. Two counts are true of the same reading — accepted events and
   * the accepted transitions that appended them — and until 2026-07-30 the page
   * printed the first under the name of the second, on a repository whose
   * ledger then held 790 and 595.
   */
  it('names the count in the masthead for what it is, against both counts', async () => {
    const { snapshot, eventCount, transitionCount } = await snapshotWithLedgerCounts();
    expect(transitionCount).toBeLessThan(eventCount);
    expect(snapshot.snapshot.event_count).toBe(eventCount);

    for (const surface of [FILE, SERVED]) {
      const { view } = renderPage(snapshot, surface);
      const masthead = view.container.querySelector('.masthead__meta')?.textContent ?? '';

      expect(masthead).toContain(`${eventCount} recorded events`);
      expect(masthead).not.toContain('transitions');
      expect(masthead).not.toContain(`${transitionCount} recorded`);
    }
  });

  /**
   * The same defect, a second time, found by `C04` rather than named by the
   * program: a Run's timeline is one entry per **event** (`queries.ts:628`) and
   * was labelled transitions too. A session that fixed only the three sites the
   * evidence listed would have left this one saying the wrong word.
   */
  it('names a Run’s timeline count for what it is: the events that Run recorded', async () => {
    const snapshot = await delegatedRunSnapshot();
    const entries = snapshot.runs[0]?.timeline.length ?? 0;
    expect(entries).toBeGreaterThan(0);

    const { text } = renderPage(snapshot);
    expect(text()).toContain(`Timeline (${entries} recorded events)`);
    expect(text()).not.toContain('recorded transitions');
  });

  it('makes none of rule 11’s forbidden claims on the surface that acts', async () => {
    for (const snapshot of [
      await awaitingAcceptanceSnapshot(),
      await unconfirmedPublishSnapshot(),
      await interruptedRunSnapshot(),
    ]) {
      const { text } = renderPage(snapshot, SERVED);
      expect(findForbiddenClaims(text())).toEqual([]);
    }
  });
});

/**
 * **Rule 10, over the one thing the page had no right to say** (ADR-0062 D-1,
 * D-4).
 *
 * `execution === 'pending'` is `run.started` with no terminal event. It is the
 * same record whether that Run's process is executing, was killed, or died —
 * which is why `recordInterruptedRuns` decides that question from the **run
 * lock** and never from the record. The page decided it from the record anyway,
 * in three sentences, in **both modes**, and neither the rule set nor a guard
 * nor a test caught it.
 *
 * The assertions are over **rendered output**, in both modes, because that is
 * where the rule is a fact — and because a later session adding a `served`
 * branch to this view should be caught by a two-mode test rather than by a
 * reviewer.
 */
describe('rule 10, amended — the page never says what is happening now', () => {
  /** The claims the page made about a record that cannot support any of them. */
  const LIVE_CLAIMS = ['active right now', 'still active', 'under way'];

  it('says none of it over a Run the record shows no ending for, in either mode', async () => {
    const snapshot = await pendingRunSnapshot();
    // Without this the assertion holds vacuously: the state has to be on the page.
    expect(snapshot.runs.filter((run) => run.execution === 'pending')).toHaveLength(1);

    for (const surface of [FILE, SERVED]) {
      const rendered = renderPage(snapshot, surface).text().toLowerCase();
      for (const claim of LIVE_CLAIMS) expect(rendered).not.toContain(claim);
    }
  });

  it('says none of it over a record whose every Run has an ending, in either mode', async () => {
    const snapshot = await interruptedRunSnapshot();
    expect(snapshot.runs.filter((run) => run.execution === 'pending')).toHaveLength(0);
    expect(snapshot.runs.length).toBeGreaterThan(0);

    for (const surface of [FILE, SERVED]) {
      const rendered = renderPage(snapshot, surface).text().toLowerCase();
      for (const claim of LIVE_CLAIMS) expect(rendered).not.toContain(claim);
    }
  });

  /**
   * **The correction slot** (`development-loop.md` §"Standing decisions" 5.2),
   * and it is the increment's own subject rather than a neighbouring one.
   *
   * The Runs view's grouping was written beside two others in increment 36, and
   * all three say **"right now"** in a document about **then**. The Cases and
   * Signals sentences differ from the Runs one in an important way, and the
   * report says so rather than folding them together: what they claim is
   * **record-true** — the record decides whether a Case is completed and whether
   * a Signal has a Case opened from it — so this is rule 10's live-**reading**
   * ban and not an invented claim. It is fixed here because the alternative is
   * leaving the phrase this increment exists to remove on two views of the same
   * page.
   */
  it('never says "right now" about the record on any view, in either mode', async () => {
    for (const snapshot of [await pendingRunSnapshot(), await interruptedRunSnapshot()]) {
      for (const surface of [FILE, SERVED]) {
        expect(renderPage(snapshot, surface).text().toLowerCase()).not.toContain('right now');
      }
    }
  });
});

/**
 * **The one fact the page reads from outside the record** (ADR-0062 D-5).
 *
 * It is the first claim on this page that can change with no event in between,
 * so the assertions are about the three things that keep it honest: it is in
 * the **observed** register, it is stated **with the moment it was read**, and
 * it never becomes a statement about a Run.
 */
describe('rule 10, amended — an observation from outside the record carries its moment', () => {
  /** The panel that carries the observation, found by its own chip. */
  const runLockPanel = (view: ReturnType<typeof renderPage>['view']): string =>
    [...view.container.querySelectorAll('.panel')].find((node) =>
      (node.textContent ?? '').includes('this project’s run lock'),
    )?.textContent ?? '';

  it('states a live holder as observed, with its moment and its pid, in either mode', async () => {
    const snapshot = await heldRunLockSnapshot();
    expect(snapshot.snapshot.run_lock.state).toBe('held');
    const holder = snapshot.snapshot.run_lock.holder;
    expect(holder).not.toBeNull();

    for (const surface of [FILE, SERVED]) {
      const { view, text } = renderPage(snapshot, surface);
      expect(text()).toContain(
        'A process held this project’s run lock when this reading was taken',
      );
      // The moment, rendered — not left to the masthead, and not absent.
      expect(text()).toContain('Read at');
      expect(text()).toContain(when(snapshot.snapshot.run_lock.observed_at));
      expect(text()).toContain(`pid ${holder?.pid}`);
      // The register the fact belongs to, on the panel that carries it.
      expect(runLockPanel(view)).toContain('observed');
    }
  });

  it('says a lock whose process is gone is a state reading cannot cure', async () => {
    const snapshot = await pendingRunSnapshot();
    expect(snapshot.snapshot.run_lock.state).toBe('stale');

    for (const surface of [FILE, SERVED]) {
      const { text } = renderPage(snapshot, surface);
      expect(text()).toContain('that process was not running when this reading was taken');
      expect(text()).toContain('recorded interrupted by the next command that opens a write');
      expect(text()).toContain('Reading this page records nothing and reclaims nothing');
    }
  });

  it('says nothing held it when nothing did, and shows no holder', async () => {
    const snapshot = await delegatedRunSnapshot();
    expect(snapshot.snapshot.run_lock.state).toBe('none');
    expect(snapshot.snapshot.run_lock.holder).toBeNull();

    const { text } = renderPage(snapshot);
    expect(text()).toContain('No process held this project’s run lock');
    expect(text()).toContain('Read at');
    expect(text()).not.toContain('Took the lock');
  });

  /**
   * The cut, asserted as a cut (ADR-0062 D-10.4): the observation is never
   * attributed to any particular Run. "One Run at a time" is a product rule, not
   * a fact a lock carries, and pairing the two would be inference.
   */
  it('never turns the lock into a claim about a Run, in any state or either mode', async () => {
    for (const snapshot of [
      await heldRunLockSnapshot(),
      await pendingRunSnapshot(),
      await delegatedRunSnapshot(),
    ]) {
      const lock = snapshot.snapshot.run_lock;
      const runIds = snapshot.runs.map((run) => run.run_id);
      expect(runIds.length).toBeGreaterThan(0);

      // The payload first: the observation carries no Run id, and its note says
      // so rather than leaving a reader to notice.
      expect(lock.note).toContain('never a Run');
      for (const runId of runIds) expect(JSON.stringify(lock)).not.toContain(runId);

      for (const surface of [FILE, SERVED]) {
        const panel = runLockPanel(renderPage(snapshot, surface).view);
        expect(panel.length).toBeGreaterThan(0);
        for (const runId of runIds) expect(panel).not.toContain(runId);
        for (const inference of ['run is running', 'run is executing', 'currently running']) {
          expect(panel.toLowerCase()).not.toContain(inference);
        }
      }
    }
  });

  it('makes none of rule 11’s forbidden claims while saying all of that', async () => {
    for (const snapshot of [await heldRunLockSnapshot(), await pendingRunSnapshot()]) {
      for (const surface of [FILE, SERVED]) {
        expect(findForbiddenClaims(renderPage(snapshot, surface).text())).toEqual([]);
      }
    }
  });
});

describe('rules 10, 11 and 12 — what the page says about itself', () => {
  it('says it is a snapshot, and names the command that refreshes it', async () => {
    const { text } = renderPage(await delegatedRunSnapshot());
    expect(text()).toContain('not a live view');
    expect(text()).toContain('continuity studio');
  });

  it('renders every state with a word beside its colour', async () => {
    const { view } = renderPage(await failedVerificationSnapshot());
    for (const chip of view.container.querySelectorAll('.chip')) {
      expect((chip.textContent ?? '').trim().length).toBeGreaterThan(0);
    }
  });

  it('qualifies every actor it shows', async () => {
    const { text } = renderPage(await delegatedRunSnapshot());
    expect(text()).toContain('a display claim Continuity does not authenticate');
  });

  /**
   * **Wording rule 19, on the page that renders a Profile** (ADR-0058 D-G,
   * D-I).
   *
   * The page shows a worker binding's declared tier and effort as what was
   * **requested**, and it says so in a note beside the table rather than in a
   * chip: a badge is a claim compressed until its qualifications are gone, and
   * the qualification here is the whole of the fact.
   *
   * The negative half is the load-bearing one. The catalog entry's own label
   * reads "a live call to the Anthropic Messages API, billed to the API
   * account" — true of an inference step and false of a delegated worker, which
   * is billed to its own subscription and makes no such call. A page that
   * printed it would be lying in the vendor's own words, so the page never
   * reaches for a label at all: `StudioCommand` carries the tier id, the
   * effort, and the reason a person wrote, and nothing else.
   */
  it('says a worker model was requested, and never what ran', async () => {
    const { text } = renderPage(await delegatedRunSnapshot());
    const page = text();

    expect(page).toContain('anthropic.claude-haiku-4-5');
    expect(page).toContain('Worker model requested');
    expect(page).toContain('at low effort');
    // The reason a person wrote is shown with the tier it justifies: a review
    // that hid it would be showing a choice without its ground.
    expect(page).toContain('The cheapest tier that has finished this Brief unaided.');
    // The binding that declares none says so, rather than borrowing its
    // neighbour's.
    expect(page).toContain('none');

    // Never a claim about what ran — and the forbidden forms are written so
    // that they cannot match the page's own **denials**, which say the words
    // "ran on" on purpose. A lexical check cannot tell a claim from a negation
    // of one, so each phrase below names a model where an affirmative claim
    // would and a denial never does.
    for (const claim of [
      'ran on anthropic',
      'ran on claude',
      'ran with anthropic',
      'used anthropic',
      'used claude',
      'was anthropic',
      'reported model',
      'model reported',
      'verified model',
    ]) {
      expect(page.toLowerCase(), claim).not.toContain(claim);
    }
    // The denial itself is present, which is the other half of the same rule:
    // the page states the limit rather than leaving it to be inferred.
    expect(page.toLowerCase()).toContain('says what it ran on');
    // And never the catalog entry's own label, which describes a channel that
    // is not in play.
    expect(page).not.toContain('Messages API');
    expect(page).not.toContain('billed to the API account');
  });

  it('makes none of rule 11’s forbidden claims', async () => {
    for (const snapshot of [
      await unconfirmedPublishSnapshot(),
      await confirmedPublishSnapshot(),
      await carriedCommitsPublishSnapshot(),
      await delegatedRunSnapshot(),
      await failedVerificationSnapshot(),
      await interruptedRunSnapshot(),
      await resumedRunSnapshot(),
    ]) {
      const { text } = renderPage(snapshot);
      expect(findForbiddenClaims(text())).toEqual([]);
    }
    expect(STUDIO_WORDING_RULES).toHaveLength(19);
  });
});

/**
 * **Rule 15** — a resumed attempt says what it carried and what it re-ran, and
 * "resume" is never shown where it is not possible (ADR-0034 D-N).
 *
 * Both snapshots below were produced by the runtime: a Run interrupted after
 * its inference step recorded, and the continuation of it.
 */
describe('rule 15 — a continuation says what it carried, and never reads as the Run it continues', () => {
  it('renders a resumed Run as a NEW Run that names the one it continues', async () => {
    const snapshot = await resumedRunSnapshot();
    const { text } = renderPage(snapshot);
    const resumed = snapshot.runs.find((run) => run.resumes_run_id !== null);
    const prior = snapshot.runs.find((run) => run.resumes_run_id === null);

    expect(resumed).toBeDefined();
    expect(resumed?.run_id).not.toBe(prior?.run_id);
    expect(resumed?.attempt).toBe(2);
    expect(text()).toContain('continues an interrupted Run');
    expect(text()).toContain(prior?.run_id ?? 'no prior run');
    expect(text()).toContain('This is a new Run');
    // Never as the same Run, and never as one still running.
    expect(text()).not.toContain('still running');
    // The Run it continues stays interrupted on the page, exactly as recorded.
    expect(prior?.execution).toBe('interrupted');
  });

  it('renders a replayed step as replayed, and never as re-verified', async () => {
    const snapshot = await resumedRunSnapshot();
    const { text } = renderPage(snapshot);
    const resumed = snapshot.runs.find((run) => run.resumes_run_id !== null);
    const replayed = resumed?.steps.filter((step) => step.replayed_from !== null) ?? [];
    const own = resumed?.steps.filter((step) => step.replayed_from === null) ?? [];

    expect(replayed).toHaveLength(1);
    expect(own.map((step) => step.executor)).toEqual(['command', 'check']);
    expect(text()).toContain('replayed, not performed here');
    expect(text()).toContain('No model was invoked for it');
    expect(text()).toContain('a carried answer is never carried verification');
    // Every Check result on the page is this Run's own.
    expect(resumed?.checks.length).toBeGreaterThan(0);
  });

  /**
   * Amended in increment 34 (ADR-0057 D-C): the continuation the record
   * proposes — a non-publishing plan — is now offered, and the control reads
   * "Start this Run", the write it performs: a continuation is a NEW Run that
   * names the one it continues, and no control anywhere reads "resume".
   */
  it('offers the continuation the record proposes, and no control reads "resume"', async () => {
    const snapshot = await resumableInterruptedRunSnapshot();
    const { text } = renderPage(snapshot, SERVED);
    const interrupted = snapshot.runs.find((run) => run.execution === 'interrupted');

    expect(interrupted?.next_command?.command).toBe(
      `continuity run start --resume ${interrupted?.run_id}`,
    );
    expect(interrupted?.next_command?.act).toBe('run-start');
    expect(interrupted?.next_command?.run_start?.resume_run_id).toBe(interrupted?.run_id);
    // What it carries is still said in words, and the fresh attempt beside it.
    expect(interrupted?.next_command?.note).toContain('A fresh attempt is still available');
    expect(text()).toContain('carries 1 recorded answer');
    // No control anywhere reads "resume": a continuation starts a Run.
    for (const control of screen.queryAllByRole('button')) {
      expect((control.textContent ?? '').toLowerCase()).not.toContain('resume');
    }
  });

  it('prints the fresh-attempt line in file mode, which still has no form for any act', async () => {
    const snapshot = await interruptedRunSnapshot();
    const { view, text } = renderPage(snapshot);
    const interrupted = snapshot.runs.find((run) => run.execution === 'interrupted');

    expect(interrupted?.next_command?.command).toContain('continuity run start --case');
    expect(interrupted?.next_command?.command).not.toContain('--resume');
    // Never silence: the page says why this Run cannot be continued.
    expect(text()).toContain('Nothing on its record can be carried forward');
    // The record proposes the act; the file-mode page still prints the line,
    // because a file cannot post and pretends nothing else.
    expect(interrupted?.next_command?.act).toBe('run-start');
    expect(view.container.querySelectorAll('form')).toHaveLength(0);
  });

  it('says why a delegated Run cannot be continued, rather than offering one', async () => {
    const snapshot = await delegatedRunSnapshot();
    // Whatever else is true of a delegated Run, no line on this page offers to
    // continue one: the clone it worked in is gone and no record can rebuild it.
    for (const run of snapshot.runs) {
      expect(run.next_command?.command ?? '').not.toContain('--resume');
    }
  });
});

/**
 * **Rule 18** — a Profile review says which register moved, and what accepting it
 * does (ADR-0037 D-E item 3).
 *
 * This page is the one surface that cannot derive the sentence: it renders the
 * **accepted** Profile and never a diff, so there is no consequence to compute.
 * What it owes its reader is the register statement itself — which of the two
 * things it already shows is a record, and which is authority. It is a static
 * note, and it stays one: `apps/studio/src` imports only types, so no core
 * function could reach the bundle without breaking guard 15.
 */
describe('rule 18 — the page says which of the two things it shows is authority', () => {
  it('separates the record from the authority, and says a binding is resolved by name', async () => {
    const { text } = renderPage(await delegatedRunSnapshot());
    const project = screen.getByRole('region', { name: 'Project' });
    const note = within(project).getByText(/A deterministic fact and a bound command/);
    expect(note).toBeTruthy();
    expect(text()).toContain('a record of a moment');
    expect(text()).toContain('what a Run executes, resolved');
    expect(text()).toContain('what one of those scripts does today is the project’s own');
    expect(text()).toContain('it is the only thing that ever looks');
  });

  it('never says the accepted Profile is stale, and offers no control that could act on it', async () => {
    const { text } = renderPage(await delegatedRunSnapshot());
    // Rule 11 over the whole page, re-run because this note is new text on it.
    expect(findForbiddenClaims(text())).toEqual([]);
    expect(/stale|no longer valid|no longer true|needs a rescan/i.test(text())).toBe(false);
    // §7 entry 11's cut is unchanged: a Profile is accepted at a terminal. The
    // page names `continuity init` as a line and offers nothing that could run it.
    expect(text()).toContain('continuity init');
    expect(
      within(screen.getByRole('region', { name: 'Project' })).queryAllByRole('button'),
    ).toEqual([]);
  });
});

describe('the four views', () => {
  it('renders all four, each as a labelled region', async () => {
    renderPage(await delegatedRunSnapshot());
    for (const name of ['Cases', 'Runs', 'Signals', 'Project']) {
      expect(screen.getByRole('region', { name })).toBeTruthy();
    }
  });

  it('shows the reviewed bounds a person approved, environment list included', async () => {
    const { text } = renderPage(await delegatedRunSnapshot());
    expect(text()).toContain('Environment handed over');
    expect(text()).toContain('PATH, HOME, LANG');
    expect(text()).toContain('names variables and never values');
  });

  it('shows a Signal as an ask with no authority', async () => {
    const { text } = renderPage(await delegatedRunSnapshot());
    expect(text()).toContain('no mutation authority');
    expect(text()).toContain('Deduplication is by fingerprint');
  });

  /**
   * ADR-0032 D-I: the gap ADR-0031 deviation 5 stated on this page is closed.
   * Two things are asserted — the rows are there, and the sentence that said
   * they were missing is gone, so the page never claims a gap it no longer has.
   */
  it('lists the Briefs the project accepted, with the digest the acceptance pinned', async () => {
    const { text } = renderPage(await acceptedBriefSnapshot());
    const project = screen.getByRole('region', { name: 'Project' });
    const rendered = within(project).getByText(/Briefs this project has accepted/);
    expect(rendered).toBeTruthy();
    expect(text()).toContain('project.fix-the-outbox@1.0.0');
    expect(text()).toContain('read these exact bytes and pinned their digest');
    // Rule 11 again, on the rows themselves: an accepted Brief is recorded, and
    // nothing about it reads as reviewed, approved, or done.
    expect(findForbiddenClaims(text())).toEqual([]);
    // The Brief's own prose is not rendered: what is shown is what was pinned.
    expect(text()).not.toContain('Change nothing else');
    // And the page no longer says the listing is missing.
    expect(text()).not.toContain('gap in the view');
  });

  it('says so plainly when no Brief has been accepted', async () => {
    const { text } = renderPage(await delegatedRunSnapshot());
    expect(text()).toContain('No Brief has been accepted in this project yet.');
  });
});

describe('increment 32 — the four proposal controls, under rules 13 and 14', () => {
  it('shows every proposed target whole, in both modes (D-E)', async () => {
    const snapshot = await proposalsAwaitingSnapshot();
    const { text } = renderPage(snapshot, FILE);

    // The Procedure's steps, the Brief's text, the Profile's change and the
    // proposal's conditions are on the screen — more than the terminal shows.
    expect(text()).toContain('Committed Procedure awaiting acceptance');
    expect(text()).toContain('Evaluate the declared-test Check');
    expect(text()).toContain('Committed Brief awaiting acceptance');
    expect(text()).toContain('Fix the failing outbox test without changing the declared suite.');
    expect(text()).toContain('A rescan proposes changes to the Project Profile');
    expect(text()).toContain('fact added');
    expect(text()).toContain('Committed Case proposal awaiting opening');
    expect(text()).toContain('Verify the declared outbox test end to end');
  });

  it('offers no control in file mode: every proposal keeps its printed line', async () => {
    const snapshot = await proposalsAwaitingSnapshot();
    const { view, text } = renderPage(snapshot, FILE);

    expect(view.container.querySelectorAll('form')).toHaveLength(0);
    expect(view.container.querySelectorAll('button')).toHaveLength(0);
    expect(text()).toContain('continuity procedure accept');
    expect(text()).toContain('continuity brief accept');
    expect(text()).toContain('continuity init --accept');
    expect(text()).toContain('continuity case open --from');
  });

  it('renders an acceptance control only after a reason is chosen, reading exactly the recording label', async () => {
    const snapshot = await proposalsAwaitingSnapshot();
    const { view } = renderPage(snapshot, SERVED);
    const user = userEvent.setup();

    // Four acceptance forms and one opening form exist; no control does yet.
    expect(view.container.querySelectorAll('form').length).toBeGreaterThanOrEqual(4);
    expect(view.container.querySelectorAll('button')).toHaveLength(0);

    const procedureForm = view.container.querySelector(
      'form[action="/decision/procedure-acceptance"]',
    ) as HTMLFormElement;
    expect(procedureForm).not.toBeNull();
    const radios = within(procedureForm).getAllByRole('radio');
    expect(radios).toHaveLength(4);
    expect(radios.every((radio) => !(radio as HTMLInputElement).checked)).toBe(true);

    await user.click(radios[0] as HTMLElement);
    const control = within(procedureForm).getByRole('button');
    expect(control.textContent).toBe(RECORDING_CONTROL_LABEL);
    for (const forbidden of FORBIDDEN_CONTROL_LABELS) {
      expect(control.textContent?.toLowerCase()).not.toBe(forbidden);
    }
  });

  it('renders the opening control only after a Signal is chosen, reading exactly the opening label', async () => {
    const snapshot = await proposalsAwaitingSnapshot();
    const { view, text } = renderPage(snapshot, SERVED);
    const user = userEvent.setup();

    const openingForm = view.container.querySelector(
      'form[action="/case/opening"]',
    ) as HTMLFormElement;
    expect(openingForm).not.toBeNull();
    // The Signal is chosen from the record's own open Signals, never typed:
    // radios, none pre-selected, and no text input anywhere on the form.
    expect(openingForm.querySelectorAll('input[type="text"]')).toHaveLength(0);
    const signals = within(openingForm).getAllByRole('radio');
    expect(signals).toHaveLength(1);
    expect((signals[0] as HTMLInputElement).checked).toBe(false);
    expect(within(openingForm).queryByRole('button')).toBeNull();

    await user.click(signals[0] as HTMLElement);
    const control = within(openingForm).getByRole('button');
    expect(control.textContent).toBe(OPENING_CONTROL_LABEL);
    // Opening records no Decision, and the form says so in words.
    expect(text()).toContain('No Decision is recorded');
  });

  it('posts natively from every proposal form: an action, a method, and no script call', async () => {
    const snapshot = await proposalsAwaitingSnapshot();
    const { view } = renderPage(snapshot, SERVED);

    for (const form of view.container.querySelectorAll('form')) {
      expect(form.getAttribute('method')).toBe('post');
      expect(form.getAttribute('action')).toMatch(/^\/(decision|case)\//);
    }
  });

  it('makes none of rule 11’s forbidden claims on the page that proposes', async () => {
    const snapshot = await proposalsAwaitingSnapshot();
    const { text } = renderPage(snapshot, SERVED);
    expect(findForbiddenClaims(text())).toEqual([]);
    expect(STUDIO_WORDING_RULES.length).toBe(19);
  });
});

describe('increment 33 — the Signal-recording control, under rules 13 and 14', () => {
  it('shows the committed envelope whole, in both modes (ADR-0056 D-B)', async () => {
    const snapshot = await signalEnvelopeAwaitingSnapshot();
    for (const surface of [FILE, SERVED]) {
      const { text } = renderPage(snapshot, surface);
      expect(text()).toContain('Committed Signal envelope awaiting recording');
      expect(text()).toContain('The retry behaviour needs a verified Case.');
      expect(text()).toContain('tiny-orders:test.regressed:retry');
      expect(text()).toContain('.continuity/signals/orders-retry.signal.json');
    }
  });

  it('offers no control in file mode: the proposal keeps its printed line', async () => {
    const snapshot = await signalEnvelopeAwaitingSnapshot();
    const { view, text } = renderPage(snapshot, FILE);

    expect(view.container.querySelectorAll('form')).toHaveLength(0);
    expect(view.container.querySelectorAll('button')).toHaveLength(0);
    expect(text()).toContain('continuity signal submit .continuity/signals/');
  });

  it('offers the control plainly in served mode, reading exactly the signal label', async () => {
    const snapshot = await signalEnvelopeAwaitingSnapshot();
    const { view, text } = renderPage(snapshot, SERVED);

    // The committed file is the act's whole input: there is no choice within
    // the act, so the control exists plainly (rule 13, amended) — and it
    // names the write it performs, which records no Decision.
    const form = view.container.querySelector(
      'form[action="/signal/recording"]',
    ) as HTMLFormElement;
    expect(form).not.toBeNull();
    expect(form.getAttribute('method')).toBe('post');
    const control = within(form).getByRole('button');
    expect(control.textContent).toBe(SIGNAL_CONTROL_LABEL);
    for (const forbidden of FORBIDDEN_CONTROL_LABELS) {
      expect(control.textContent?.toLowerCase()).not.toBe(forbidden);
    }
    expect(text()).toContain('records no Decision');

    // The page sends only the act's identity: the CSRF echo and the digest of
    // the committed bytes. No text input, and no field that could carry a
    // summary, a fingerprint, or any domain content.
    expect(form.querySelectorAll('input[type="text"], textarea, select')).toHaveLength(0);
    const hidden = [...form.querySelectorAll('input[type="hidden"]')].map((input) =>
      input.getAttribute('name'),
    );
    expect(hidden.sort()).toEqual(['csrf_token', 'envelope_digest']);
  });

  it('makes none of rule 11’s forbidden claims on the page that proposes the recording', async () => {
    const snapshot = await signalEnvelopeAwaitingSnapshot();
    const { text } = renderPage(snapshot, SERVED);
    expect(findForbiddenClaims(text())).toEqual([]);
  });
});

/**
 * **The owner's ask of 2026-08-02**, judged behaviourally rather than as a
 * source-level reading (ADR-0056 D-E, D-F).
 *
 * The consumer suite that decided the delegated Case read what the source
 * declares — a stylesheet rule, a pair of derived groups, a comparator's
 * operands — and said so in each of its own names. These assertions read what
 * the page renders, which is the different instrument the design promised, and
 * they run after the candidate was adopted.
 *
 * The snapshot is the runtime's own: two Cases in two lifecycles, two Signals,
 * one Run. Nothing here is hand-authored, and the binding rule of ADR-0031 D-M
 * is unchanged.
 */
describe('the ask of 2026-08-02 — completed objects are held back, and the record reads newest first', () => {
  it('renders the open Case in the view and the completed one behind a disclosure', async () => {
    const snapshot = await twoLifecyclesSnapshot();
    const { view } = renderPage(snapshot);
    const cases = view.container.querySelector('#cases') as HTMLElement;

    const completed = snapshot.cases.filter((entry) => entry.lifecycle === 'completed');
    const open = snapshot.cases.filter((entry) => entry.lifecycle !== 'completed');
    expect(completed).toHaveLength(1);
    expect(open).toHaveLength(1);

    // The open Case is rendered outside every disclosure; the completed one is
    // inside one. "Held back" is a fact about where it is in the document, not
    // about a word.
    const heading = (title: string) =>
      [...cases.querySelectorAll('h3')].find((node) => node.textContent === title);
    const openHeading = heading(open[0]!.title);
    const completedHeading = heading(completed[0]!.title);
    expect(openHeading).toBeDefined();
    expect(completedHeading).toBeDefined();
    expect(openHeading!.closest('details')).toBeNull();
    expect(completedHeading!.closest('details')).not.toBeNull();
  });

  it('says how many it is holding back, and offers the whole record from the same place', async () => {
    const snapshot = await twoLifecyclesSnapshot();
    const { view } = renderPage(snapshot);
    const cases = view.container.querySelector('#cases') as HTMLElement;

    const completed = snapshot.cases.filter((entry) => entry.lifecycle === 'completed');
    const summary = [...cases.querySelectorAll('details > summary')].find((node) =>
      /completed/i.test(node.textContent ?? ''),
    );
    expect(
      summary,
      'the Cases view holds completed Cases back with no summary naming them',
    ).toBeDefined();
    // The count is stated, so a reader knows what is not on the screen.
    expect(summary!.textContent).toContain(String(completed.length));
    // And the whole record is offered from that same control: the held-back
    // Case is in the document, one keystroke away, never dropped.
    const details = summary!.closest('details') as HTMLDetailsElement;
    expect(details.textContent).toContain(completed[0]!.title);
  });

  it('holds finished Runs back the same way, and names how many', async () => {
    const snapshot = await twoLifecyclesSnapshot();
    const { view } = renderPage(snapshot);
    const runs = view.container.querySelector('#runs') as HTMLElement;
    expect(snapshot.runs.length).toBeGreaterThan(0);

    const summary = [...runs.querySelectorAll('details > summary')].find((node) =>
      /finished/i.test(node.textContent ?? ''),
    );
    expect(
      summary,
      'the Runs view holds finished Runs back with no summary naming them',
    ).toBeDefined();
    expect(summary!.textContent).toContain(String(snapshot.runs.length));
    expect(summary!.closest('details')!.textContent).toContain(snapshot.runs[0]!.run_id);
  });

  it('renders Cases newest first, by the time each was opened', async () => {
    const snapshot = await twoLifecyclesSnapshot();
    const { view } = renderPage(snapshot);
    const cases = view.container.querySelector('#cases') as HTMLElement;
    const rendered = renderedOrder(
      cases,
      snapshot.cases.map((entry) => entry.title),
    );
    const newestFirst = [...snapshot.cases]
      .sort((left, right) => right.created_at.localeCompare(left.created_at))
      .map((entry) => entry.title);
    expect(rendered).toEqual(newestFirst);
    // The record itself composed them oldest-first, so the assertion above is
    // deciding something rather than agreeing with the input.
    expect(newestFirst).not.toEqual(snapshot.cases.map((entry) => entry.title));
  });

  it('renders Signals newest first, by the time each was recorded', async () => {
    const snapshot = await twoLifecyclesSnapshot();
    const { view } = renderPage(snapshot);
    const signals = view.container.querySelector('#signals') as HTMLElement;
    const rendered = renderedOrder(
      signals,
      snapshot.signals.map((signal) => signal.summary),
    );
    const newestFirst = [...snapshot.signals]
      .sort((left, right) => right.received_at.localeCompare(left.received_at))
      .map((signal) => signal.summary);
    expect(rendered).toEqual(newestFirst);
    expect(newestFirst).not.toEqual(snapshot.signals.map((signal) => signal.summary));
  });

  it('makes none of rule 11’s forbidden claims over the split rendering', async () => {
    const snapshot = await twoLifecyclesSnapshot();
    expect(findForbiddenClaims(renderPage(snapshot).text())).toEqual([]);
    expect(findForbiddenClaims(renderPage(snapshot, SERVED).text())).toEqual([]);
  });
});

/** The order a view's own `h3` headings put a known set of titles in. */
function renderedOrder(view: HTMLElement, titles: readonly string[]): string[] {
  const wanted = new Set(titles);
  return [...view.querySelectorAll('h3')]
    .map((node) => node.textContent ?? '')
    .filter((text) => wanted.has(text));
}

/**
 * **The panel that offers nothing** (ADR-0061 D-7).
 *
 * It is the first panel that is identical in both modes **by construction**,
 * and the reason is the increment's own decision: the blank in its line is a
 * binding selection, and this page never originates one. Every assertion below
 * is written for both surfaces, and the two-mode test is what would catch a
 * later session adding a `served` branch to it.
 */
describe('increment 38 — the rescan that refused, printed and never offered', () => {
  it('shows the refusal verbatim, in both modes', async () => {
    const snapshot = await driftedProfileSnapshot();
    for (const surface of [FILE, SERVED]) {
      const { text } = renderPage(snapshot, surface);
      expect(text()).toContain('A rescan of this project refused, and the refusal is the diff');
      expect(text()).toContain('declares no `scripts.test`');
      expect(text()).toContain('Continuity selects among the scripts the project already declares');
    }
  });

  it('has no control and no form anywhere on it, in either mode', async () => {
    const snapshot = await driftedProfileSnapshot();
    for (const surface of [FILE, SERVED]) {
      const { view, text } = renderPage(snapshot, surface);
      // Nothing else on this document proposes an act, so the whole page is the
      // panel's own proof: no form, no button, in the mode that can send one.
      expect(view.container.querySelectorAll('form')).toHaveLength(0);
      expect(view.container.querySelectorAll('button')).toHaveLength(0);
      expect(text()).toContain('continuity init --accept --reason <reason-code> --test-script');
    }
  });

  it('labels the line a template, and says the blank is what this page may not fill', async () => {
    const snapshot = await driftedProfileSnapshot();
    const { view, text } = renderPage(snapshot, SERVED);

    // Rule 14, and the shape `CommandLine` already gives an incomplete line.
    expect(view.container.querySelectorAll('.command--incomplete')).toHaveLength(1);
    expect(text()).toContain('A template, not a line to copy');
    expect(text()).toContain('this page cannot fill it in either mode');
    expect(text()).toContain('the record proposes no such act');
  });

  it('carries no rule-18 register sentence, because a refused scan has no diff to sort', async () => {
    const snapshot = await driftedProfileSnapshot();
    const { text } = renderPage(snapshot, FILE);
    expect(text()).not.toContain('What moved in the record');
    expect(text()).not.toContain('What moved in this project’s authority');
  });

  it('never says the accepted Profile stopped loading, and makes none of rule 11’s claims', async () => {
    const snapshot = await driftedProfileSnapshot();
    const { text } = renderPage(snapshot, SERVED);
    expect(text()).toContain('still loads');
    for (const overclaim of ['no longer loads', 'fails to load', 'invalid profile']) {
      expect(text().toLowerCase()).not.toContain(overclaim);
    }
    expect(findForbiddenClaims(text())).toEqual([]);
    expect(STUDIO_WORDING_RULES.length).toBe(19);
  });

  it('renders the same document in both modes, field for field', async () => {
    const snapshot = await driftedProfileSnapshot();
    const file = renderPage(snapshot, FILE).text();
    const served = renderPage(snapshot, SERVED).text();
    // The panel's own text is in both, and the difference between the two
    // renderings is the surface's own prose rather than anything this panel does.
    const panel = (text: string) =>
      text.slice(
        text.indexOf('A rescan of this project refused'),
        text.indexOf('Deterministic facts'),
      );
    expect(panel(file)).toBe(panel(served));
    expect(panel(file).length).toBeGreaterThan(0);
  });
});
