import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { MOVES_BOARD } from '@/graphql/operations';
import { createTestApi, setWideScreen } from '@/test/api';
import { router } from '@/test/setup';
import { MovesBoard } from './MovesBoard';

async function setup() {
  const api = createTestApi();
  const preloaded = await api.preload(MOVES_BOARD);
  api.renderWithApi(<MovesBoard preloaded={preloaded} />);
  return api;
}

const names = () =>
  within(screen.getByRole('list'))
    .getAllByRole('link')
    .map((a) => a.textContent);

beforeEach(() => {
  window.history.replaceState(null, '', '/moves');
  setWideScreen(true);
});

describe('Moves board', () => {
  it('renders the preloaded board without asking the server again', async () => {
    const api = await setup();
    expect(screen.getByRole('heading', { level: 1, name: 'Moves' })).toBeInTheDocument();
    expect(names()).toEqual([
      'Arjun Venkataraman',
      'Tomasz Wróbel',
      'Daniela Ferraz',
      'Mateo Alvarez',
      'Priya Raman',
      'Hyun-woo Baek',
    ]);
    expect(screen.getByText(/2 engineers could run out of US visa/)).toBeInTheDocument();
    expect(api.requests).toEqual([]);
  });

  it('filters by coverage verdict and office', async () => {
    const user = userEvent.setup();
    await setup();
    await user.click(screen.getByRole('radio', { name: /Gap/ }));
    expect(names()).toEqual(['Tomasz Wróbel', 'Mateo Alvarez']);
    expect(screen.getByRole('status')).toHaveTextContent('Showing 2 of 6 moves');

    await user.click(screen.getByRole('radio', { name: /All/ }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Office' }), 'CALGARY');
    expect(names()).toEqual(['Arjun Venkataraman', 'Hyun-woo Baek']);
  });

  it('offers a way out when nothing matches', async () => {
    const user = userEvent.setup();
    await setup();
    await user.click(screen.getByRole('radio', { name: /Tight/ }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Office' }), 'CALGARY');
    expect(screen.getByText('No moves match these filters.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show all moves' }));
    expect(names()).toHaveLength(6);
  });

  it('sorts by US visa expiry either way', async () => {
    const user = userEvent.setup();
    await setup();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Sort' }), 'LATEST');
    expect(names()[0]).toBe('Hyun-woo Baek');
    expect(names().at(-1)).toBe('Arjun Venkataraman');
  });

  it('opens a move in a drawer and updates the board from the mutation result alone', async () => {
    const user = userEvent.setup();
    const api = await setup();
    await user.click(screen.getByRole('link', { name: 'Priya Raman' }));

    const drawer = await screen.findByRole('dialog', { name: 'Priya Raman' });
    expect(window.location.search).toBe('?move=mv-priya-raman');
    const button = await within(drawer).findByRole('button', { name: 'Mark step done' });
    expect(within(drawer).getByText('Work permit filed').closest('li')).toHaveAttribute(
      'aria-current',
      'step',
    );
    await user.click(button);
    await within(drawer).findByText('Work permit filed marked done Dec 14, 2026.');

    await user.click(within(drawer).getByRole('button', { name: 'Close move' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(window.location.search).toBe('');

    // Filing today pulls the window in: Priya moves from Tight to Covered on the board.
    const row = screen.getByRole('link', { name: 'Priya Raman' }).closest('li')!;
    expect(within(row).getByText('Covered')).toBeInTheDocument();
    expect(within(row).getByText('Work permit approved')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Covered/ })).toHaveAccessibleName('Covered 3');
    expect(api.requests).toEqual(['MoveById', 'MarkStepDone']);
  });

  it('closes the drawer with Escape and the browser back button', async () => {
    const user = userEvent.setup();
    await setup();
    await user.click(screen.getByRole('link', { name: 'Mateo Alvarez' }));
    const drawer = await screen.findByRole('dialog');
    drawer.dispatchEvent(new Event('cancel', { cancelable: true }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await user.click(screen.getByRole('link', { name: 'Mateo Alvarez' }));
    await screen.findByRole('dialog');
    window.history.replaceState(null, '', '/moves');
    window.dispatchEvent(new PopStateEvent('popstate'));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('leaves the link alone on a phone, so the move opens as a page', async () => {
    setWideScreen(false);
    const user = userEvent.setup();
    await setup();
    const link = screen.getByRole('link', { name: 'Tomasz Wróbel' });
    expect(link).toHaveAttribute('href', '/moves/mv-tomasz-wrobel');
    // Record whether the app cancelled the click, then stop jsdom from navigating.
    let cancelledByApp: boolean | null = null;
    const record = (event: MouseEvent) => {
      cancelledByApp = event.defaultPrevented;
      event.preventDefault();
    };
    document.addEventListener('click', record);
    await user.click(link);
    document.removeEventListener('click', record);
    expect(cancelledByApp).toBe(false);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('sends a shared ?move= link to the move page on a phone', async () => {
    setWideScreen(false);
    window.history.replaceState(null, '', '/moves?move=mv-daniela-ferraz');
    await setup();
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/moves/mv-daniela-ferraz'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
