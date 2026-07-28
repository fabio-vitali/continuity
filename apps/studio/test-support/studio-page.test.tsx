import { findForbiddenClaims, STUDIO_WORDING_RULES } from '@continuity/contracts/runtime';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import App from '../src/App';
import {
  acceptedBriefSnapshot,
  confirmedPublishSnapshot,
  delegatedRunSnapshot,
  failedVerificationSnapshot,
  interruptedRunSnapshot,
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
 */

function renderPage(snapshot: Awaited<ReturnType<typeof delegatedRunSnapshot>>) {
  const view = render(<App snapshot={snapshot} />);
  return { view, text: () => view.container.textContent ?? '' };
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

  it('has no button, no form, and no control that records anything', async () => {
    const { view } = renderPage(await failedVerificationSnapshot());
    expect(view.container.querySelectorAll('form')).toHaveLength(0);
    expect(view.container.querySelectorAll('button')).toHaveLength(0);
    expect(view.container.querySelectorAll('input, select, textarea')).toHaveLength(0);
  });
});

describe('rules 10, 11 and 12 — what the page says about itself', () => {
  it('says it is a snapshot, and names the command that refreshes it', async () => {
    const { text } = renderPage(await delegatedRunSnapshot());
    expect(text()).toContain('not a live view');
    expect(text()).toContain('continuity studio');
    expect(text()).toContain('records no Decision, starts no Run');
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

  it('makes none of rule 11’s forbidden claims', async () => {
    for (const snapshot of [
      await unconfirmedPublishSnapshot(),
      await delegatedRunSnapshot(),
      await failedVerificationSnapshot(),
      await interruptedRunSnapshot(),
    ]) {
      const { text } = renderPage(snapshot);
      expect(findForbiddenClaims(text())).toEqual([]);
    }
    expect(STUDIO_WORDING_RULES).toHaveLength(12);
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
