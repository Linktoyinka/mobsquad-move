import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { markStepDone } from '@/domain/moves';
import { MOVE_BY_ID } from '@/graphql/operations';
import { createTestApi, TEST_TODAY } from '@/test/api';
import { MoveDetail } from './MoveDetail';

async function setup(id = 'mv-mateo-alvarez') {
  const api = createTestApi();
  const preloaded = await api.preload(MOVE_BY_ID, { id });
  api.renderWithApi(<MoveDetail id={id} variant="page" preloaded={preloaded} />);
  return api;
}

describe('Move detail', () => {
  it('explains the coverage in one sentence and shows all ten steps', async () => {
    await setup();
    expect(screen.getByRole('heading', { level: 1, name: 'Mateo Alvarez' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /Gap/ })).toHaveTextContent(
      '6 days at risk',
    );
    expect(
      screen.getByText(
        'Filed Dec 2, 2026, the permit arrives between Jan 13 and Jan 27, 2027. The H-1B ends Jan 21, 2027, so up to 6 days have no cover.',
      ),
    ).toBeInTheDocument();
    const steps = within(screen.getByRole('region', { name: 'Steps' }));
    expect(steps.getAllByRole('listitem')).toHaveLength(10);
    expect(steps.getByText('Work permit approved').closest('li')).toHaveAttribute(
      'aria-current',
      'step',
    );
    expect(steps.getByText('Expected Jan 13 to Jan 27, 2027')).toBeInTheDocument();
  });

  it('adds a dated note to the top of the list', async () => {
    const user = userEvent.setup();
    const api = await setup();
    await user.click(screen.getByRole('button', { name: 'Add note' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Write something before adding the note.');

    await user.type(
      screen.getByRole('textbox', { name: 'Note' }),
      'Handover doc shared with the ledger team.',
    );
    expect(screen.getByText('41 of 500 characters')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add note' }));
    const first = await screen.findByText('Handover doc shared with the ledger team.');
    expect(first.closest('li')).toHaveTextContent('Dec 14, 2026');
    expect(first.closest('li')).toHaveTextContent('Harbourline Payments');
    expect(screen.getByRole('textbox', { name: 'Note' })).toHaveValue('');
    expect(api.requests).toEqual(['AddNote']);
  });

  it('shows the server refusing a step that is no longer current', async () => {
    const user = userEvent.setup();
    const api = await setup('mv-priya-raman');
    // Someone else files the permit after this page loaded.
    await api.repo.update('mv-priya-raman', (m) => markStepDone(m, 'PERMIT_FILED', TEST_TODAY));
    await user.click(screen.getByRole('button', { name: 'Mark step done' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Work permit filed can't be marked done yet: Work permit approved comes first.",
    );
  });

  it('says so when the move does not exist', async () => {
    const api = createTestApi();
    api.renderWithApi(<MoveDetail id="mv-nobody" variant="page" />);
    expect(await screen.findByRole('heading', { name: 'Move not found' })).toBeInTheDocument();
  });
});
