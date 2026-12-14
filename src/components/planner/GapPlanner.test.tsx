import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { addDays } from '@/domain/dates';
import { MOVES_BOARD, PLAN_MOVE, type PlanInputVars } from '@/graphql/operations';
import { createTestApi, TEST_TODAY } from '@/test/api';
import { GapPlanner } from './GapPlanner';

const defaults: PlanInputVars = {
  usVisaExpiry: addDays(TEST_TODAY, 60),
  permitFilingOn: addDays(TEST_TODAY, 21),
  office: 'CALGARY',
};

async function setup({ boardCached = false } = {}) {
  const api = createTestApi();
  const preloaded = await api.preload(PLAN_MOVE, { input: defaults });
  if (boardCached) {
    api.client.writeQuery({ query: MOVES_BOARD, data: (await api.preload(MOVES_BOARD))! });
  }
  api.renderWithApi(<GapPlanner today={TEST_TODAY} defaults={defaults} preloaded={preloaded} />);
  return api;
}

const verdict = () => screen.getByText(/^(Gap|Tight|Covered)/, { selector: 'p' });

describe('Gap planner', () => {
  it('shows the server-rendered plan for the starting dates without a request', async () => {
    const api = await setup();
    expect(verdict()).toHaveTextContent('GapUp to 17 days without cover');
    expect(
      screen.getByText(
        'The permit could arrive 17 days after the US visa ends; file by Dec 18, 2026 instead of Jan 4, 2027 to close the gap.',
      ),
    ).toBeInTheDocument();
    const facts = within(screen.getAllByRole('definition')[0]!.closest('dl')!);
    expect(facts.getByText('Feb 15 to Mar 1, 2027')).toBeInTheDocument();
    expect(facts.getByText('Dec 18, 2026')).toBeInTheDocument();
    expect(facts.getByText('17 days short')).toBeInTheDocument();
    expect(api.requests).toEqual([]);
  });

  it('recalculates on the server as the dates change', async () => {
    const api = await setup();
    fireEvent.change(screen.getByLabelText('US visa ends'), { target: { value: '2027-06-01' } });
    await waitFor(() => expect(verdict()).toHaveTextContent('Covered'));
    expect(verdict()).toHaveTextContent('92 days to spare');
    expect(api.requests).toEqual(['PlanMove']);
  });

  it('tries the filing date that gives the most margin', async () => {
    const user = userEvent.setup();
    await setup();
    await user.click(screen.getByRole('button', { name: 'Try filing today' }));
    expect(screen.getByLabelText('Work permit can be filed')).toHaveValue(TEST_TODAY);
    await waitFor(() => expect(verdict()).toHaveTextContent('Tight4 days to spare'));
  });

  it('puts a refusal from the server under the field it is about', async () => {
    await setup();
    const expiry = screen.getByLabelText('US visa ends');
    fireEvent.change(expiry, { target: { value: '2026-12-01' } });
    await waitFor(() => expect(expiry).toHaveAttribute('aria-invalid', 'true'));
    expect(expiry).toHaveAccessibleDescription('The US visa expiry has to be after today.');
    expect(screen.getByText('Enter both dates to see the plan.')).toBeInTheDocument();
  });

  it('asks for a date when one is cleared', async () => {
    await setup();
    fireEvent.change(screen.getByLabelText('Work permit can be filed'), { target: { value: '' } });
    expect(screen.getByLabelText('Work permit can be filed')).toHaveAccessibleDescription(
      'Enter the date the permit can be filed.',
    );
  });

  it('adds the plan to the moves and puts it on the board', async () => {
    const user = userEvent.setup();
    const api = await setup();
    await user.click(screen.getByRole('button', { name: 'Add to moves' }));
    expect(screen.getByText("Add the engineer's name.")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Engineer's name"), 'Ines Carvalho');
    await user.type(screen.getByLabelText('Role'), 'iOS Engineer');
    await user.selectOptions(screen.getByLabelText('US visa'), 'L-1B');
    await user.click(screen.getByRole('button', { name: 'Add to moves' }));

    const status = await screen.findByText(/Ines Carvalho is on the Moves board/);
    expect(status).toHaveTextContent('(Gap). Next step: Video interview.');
    expect(within(status).getByRole('link', { name: 'Open the move' })).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/moves\?move=mv-/),
    );

    const board = api.client.readQuery({ query: MOVES_BOARD })!;
    const added = board.moves.find((m) => m.engineer.name === 'Ines Carvalho')!;
    expect(added).toMatchObject({ office: 'CALGARY', usStatus: { visaType: 'L-1B' } });
    // The board was not cached yet, so it was loaded once and the new move added to it.
    expect(api.requests).toEqual(['AddMove', 'MovesBoard']);
    expect(board.moves).toHaveLength(7);
  });

  it('adds to a cached board without another request', async () => {
    const user = userEvent.setup();
    const api = await setup({ boardCached: true });
    await user.type(screen.getByLabelText("Engineer's name"), 'Kwame Mensah');
    await user.type(screen.getByLabelText('Role'), 'Platform Engineer');
    await user.click(screen.getByRole('button', { name: 'Add to moves' }));
    await screen.findByText(/Kwame Mensah is on the Moves board/);

    expect(
      api.client.readQuery({ query: MOVES_BOARD })!.moves.map((m) => m.engineer.name),
    ).toContain('Kwame Mensah');
    expect(api.requests).toEqual(['AddMove']);
  });
});
