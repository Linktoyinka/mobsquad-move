import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { router } from '@/test/setup';
import { Nav, viewerFor, ViewSwitch } from './Nav';

describe('Viewing as', () => {
  beforeEach(() => window.history.replaceState(null, '', '/moves'));

  it('knows which side a page belongs to', () => {
    expect(viewerFor('/my-move')).toBe('engineer');
    expect(viewerFor('/moves/mv-priya-raman')).toBe('client');
    expect(viewerFor('/planner')).toBe('client');
  });

  it("shows the client's pages to the client", () => {
    render(<Nav />);
    expect(screen.getByRole('link', { name: 'Moves' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Gap planner' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'My move' })).not.toBeInTheDocument();
  });

  it('shows the engineer only their own move', () => {
    window.history.replaceState(null, '', '/my-move');
    render(<Nav />);
    expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual(['My move']);
  });

  it('switches between client and engineer', async () => {
    const user = userEvent.setup();
    render(<ViewSwitch />);
    const select = screen.getByRole('combobox', { name: 'Viewing as' });
    expect(select).toHaveValue('client');
    await user.selectOptions(select, 'engineer');
    expect(router.push).toHaveBeenCalledWith('/my-move');
  });
});
