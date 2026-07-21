import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import App from './App';

function primaryNavigation() {
  return within(screen.getByRole('navigation', { name: 'Primary views' }));
}

async function acceptCheckoutSignal(user: ReturnType<typeof userEvent.setup>) {
  await user.click(primaryNavigation().getByRole('button', { name: /Inbox/ }));
  await user.click(screen.getByRole('button', { name: 'Review Signal' }));
  await user.click(screen.getByRole('button', { name: 'Deduplicate 2 matches' }));
  await user.click(screen.getByRole('button', { name: 'Accept as Case' }));
}

describe('Continuity Studio guided fixture', () => {
  it('replays Signal review through a human-gated, controllable Run', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByText('Guided fixture replay')).toBeTruthy();
    await acceptCheckoutSignal(user);

    expect(screen.getByText('DEC-CASE-42 recorded')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Open CASE-42' }));
    await user.click(screen.getByRole('button', { name: 'Review Decision' }));
    await user.click(screen.getByRole('button', { name: 'Approve & start Run' }));

    expect(screen.getAllByText('Running').length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getAllByText('Paused').length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: 'Resume' }));
    await user.click(screen.getByRole('button', { name: 'Interrupt' }));
    expect(screen.getAllByText('Interrupted').length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: 'Resume' }));
    expect(screen.getAllByText('Running').length).toBeGreaterThan(0);
  });

  it('keeps Run truth invariant while changing presentation and previews bounded diagnostics', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Inspect failed Run' }));
    const inspector = screen.getByRole('dialog', { name: /Restore checkout confirmation flow/ });
    expect(within(inspector).getAllByText('RUN-42-0', { exact: false }).length).toBeGreaterThan(0);
    expect(within(inspector).getByText('Failed')).toBeTruthy();

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Presentation verbosity' }),
      'diagnostic',
    );
    expect(within(inspector).getAllByText('RUN-42-0', { exact: false }).length).toBeGreaterThan(0);
    expect(within(inspector).getByText('Failed')).toBeTruthy();

    await user.click(within(inspector).getByRole('button', { name: /Structured records/ }));
    expect(within(inspector).getByText('Correlation & causation')).toBeTruthy();
    expect(within(inspector).getByText('policy_basis')).toBeTruthy();

    await user.click(within(inspector).getByRole('button', { name: 'Preview diagnostic bundle' }));
    const bundle = screen.getByRole('dialog', { name: 'Diagnostic bundle' });
    expect(within(bundle).getByText('Payload bound')).toBeTruthy();
    expect(within(bundle).getAllByText('2', { exact: true }).length).toBeGreaterThan(0);
    expect(within(bundle).getByText('process.env.ORDER_API_TOKEN')).toBeTruthy();
    expect(within(bundle).getByText('fixture · no real export')).toBeTruthy();
  });

  it('supports rejection, fixture scan, Profile review, and a manual Check', async () => {
    const user = userEvent.setup();
    render(<App />);

    await acceptCheckoutSignal(user);
    await user.click(primaryNavigation().getByRole('button', { name: /Now/ }));
    await user.click(screen.getByRole('button', { name: 'Reject mutation' }));
    expect(screen.getByText('Mutation rejected')).toBeTruthy();
    expect(screen.getAllByText(/No effects were applied/).length).toBeGreaterThan(0);

    await user.click(primaryNavigation().getByRole('button', { name: /Project/ }));
    await user.click(screen.getByRole('button', { name: 'Rescan Project' }));
    expect(screen.getByText(/Fixture rescan complete/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Accept all sourced changes' }));
    expect(screen.getByText('approved · replay')).toBeTruthy();

    await user.click(primaryNavigation().getByRole('button', { name: /Automations/ }));
    await user.click(screen.getByRole('button', { name: 'Run Checkout Check' }));
    expect(screen.getByText(/proposed feedback SIG-1048/)).toBeTruthy();
    expect(screen.getByText(/Mutation authority:/)).toBeTruthy();
  });
});
