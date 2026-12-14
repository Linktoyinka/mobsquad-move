import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { MY_MOVE } from '@/graphql/operations';
import { createTestApi } from '@/test/api';
import { MyMove } from './MyMove';

async function setup() {
  const api = createTestApi();
  const preloaded = await api.preload(MY_MOVE);
  api.renderWithApi(<MyMove preloaded={preloaded} />);
  return api;
}

describe('My move', () => {
  it("puts the engineer's next step first", async () => {
    await setup();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Your move to Toronto, Priya',
    );
    const next = within(screen.getByRole('region', { name: "What's next" }));
    expect(next.getByText('Work permit filed')).toBeInTheDocument();
    expect(next.getByText('Due Dec 23')).toBeInTheDocument();
    expect(next.getByRole('link', { name: 'Send 2 documents' })).toHaveAttribute(
      'href',
      '#documents',
    );
    expect(next.getByText(/Your H-1B ends Feb 23, 2027/)).toBeInTheDocument();
  });

  it('counts down to landing and the first day with <ms-countdown>', async () => {
    await setup();
    const countdowns = document.querySelectorAll('ms-countdown');
    expect([...countdowns].map((c) => [c.getAttribute('label'), c.getAttribute('date')])).toEqual([
      ['Landing in Canada', '2027-02-27'],
      ['First day at the Toronto office', '2027-03-02'],
    ]);
  });

  it('lists every step with its status', async () => {
    await setup();
    const steps = within(screen.getByRole('region', { name: 'Your steps' }));
    expect(steps.getByText('4 of 10 done')).toBeInTheDocument();
    expect(steps.getAllByRole('listitem')).toHaveLength(10);
    expect(steps.getByText('Work permit filed').closest('li')).toHaveAttribute(
      'aria-current',
      'step',
    );
  });

  it('sends a needed document and shows it in review', async () => {
    const user = userEvent.setup();
    const api = await setup();
    const docs = within(screen.getByRole('region', { name: 'Documents' }));
    expect(docs.getByText('3 of 6 accepted')).toBeInTheDocument();
    expect(docs.getAllByLabelText(/^Send /)).toHaveLength(2);

    const file = new File(['%PDF'], 'police-certificate.pdf', { type: 'application/pdf' });
    await user.upload(docs.getByLabelText('Send Police certificate'), file);

    const row = (await docs.findByText(/police-certificate\.pdf, sent Dec 14/)).closest('li')!;
    expect(within(row).getByText('In review')).toBeInTheDocument();
    expect(docs.getAllByLabelText(/^Send /)).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Send 1 document' })).toBeInTheDocument();
    expect(api.requests).toEqual(['SubmitDocument']);
  });
});
