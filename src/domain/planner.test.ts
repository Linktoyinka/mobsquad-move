import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import { permitWindow, planMove, PlanInputError, verdictFor } from './planner';

const TODAY = '2026-12-14';

describe('permit window', () => {
  it('is six to eight weeks after filing', () => {
    expect(permitWindow('2026-12-20')).toEqual({ earliest: '2027-01-31', latest: '2027-02-14' });
  });
});

describe('verdict', () => {
  it('needs two full weeks of margin to call a move covered', () => {
    expect(verdictFor(30)).toBe('COVERED');
    expect(verdictFor(14)).toBe('COVERED');
    expect(verdictFor(13)).toBe('TIGHT');
    expect(verdictFor(0)).toBe('TIGHT');
    expect(verdictFor(-1)).toBe('GAP');
  });
});

describe('planMove', () => {
  it('covers a move with room to spare', () => {
    const plan = planMove(
      { usVisaExpiry: '2027-03-01', permitFilingOn: '2026-12-20', office: 'CALGARY' },
      TODAY,
    );
    expect(plan.window).toEqual({ earliest: '2027-01-31', latest: '2027-02-14' });
    expect(plan.latestSafeFilingOn).toBe('2027-01-04');
    expect(plan.marginDays).toBe(15);
    expect(plan.daysAtRisk).toBe(0);
    expect(plan.verdict).toBe('COVERED');
    expect(plan.recommendation).toBe(
      'Filing on Dec 20, 2026 has the permit in by Feb 14, 2027 at the latest, 15 days before the US visa ends, so the Calgary start can be planned now.',
    );
  });

  it('flags a tight move and names the filing date that restores a two-week buffer', () => {
    const plan = planMove(
      { usVisaExpiry: '2027-03-25', permitFilingOn: '2027-01-20', office: 'TORONTO' },
      TODAY,
    );
    expect(plan.verdict).toBe('TIGHT');
    expect(plan.marginDays).toBe(8);
    expect(plan.latestSafeFilingOn).toBe('2027-01-28');
    expect(plan.recommendation).toContain('file by Jan 14, 2027 to keep a two-week buffer');
  });

  it('says so when no earlier filing date can make a tight move comfortable', () => {
    const plan = planMove(
      { usVisaExpiry: '2027-02-20', permitFilingOn: '2026-12-20', office: 'HALIFAX' },
      TODAY,
    );
    expect(plan.verdict).toBe('TIGHT');
    expect(plan.marginDays).toBe(6);
    expect(plan.recommendation).toBe(
      'Only 6 days to spare and no earlier date gives a two-week buffer, so file today and agree remote cover for the last 8 days before Feb 20, 2027.',
    );
  });

  it('measures a gap in days and gives the latest safe filing date', () => {
    const plan = planMove(
      { usVisaExpiry: '2027-04-01', permitFilingOn: '2027-02-20', office: 'VANCOUVER' },
      TODAY,
    );
    expect(plan.verdict).toBe('GAP');
    expect(plan.marginDays).toBe(-16);
    expect(plan.daysAtRisk).toBe(16);
    expect(plan.latestSafeFilingOn).toBe('2027-02-04');
    expect(plan.recommendation).toBe(
      'The permit could arrive 16 days after the US visa ends; file by Feb 4, 2027 instead of Feb 20, 2027 to close the gap.',
    );
  });

  it('plans cover when even filing today leaves a gap', () => {
    const plan = planMove(
      { usVisaExpiry: '2027-02-01', permitFilingOn: '2026-12-20', office: 'TORONTO' },
      TODAY,
    );
    expect(plan.verdict).toBe('GAP');
    expect(plan.daysAtRisk).toBe(13);
    // Filing today ends the window on Feb 8, a week after expiry.
    expect(plan.recommendation).toBe(
      'Even filing today leaves up to 7 days without a valid permit, so plan cover from Feb 1, 2027 to Feb 8, 2027 now.',
    );
  });

  it('accepts filing today', () => {
    const plan = planMove(
      { usVisaExpiry: addDays(TODAY, 90), permitFilingOn: TODAY, office: 'CALGARY' },
      TODAY,
    );
    expect(plan.marginDays).toBe(34);
  });

  it.each([
    [{ usVisaExpiry: '2026-12-14', permitFilingOn: TODAY }, 'usVisaExpiry'],
    [{ usVisaExpiry: '2027-05-01', permitFilingOn: '2026-12-13' }, 'permitFilingOn'],
    [{ usVisaExpiry: 'next spring', permitFilingOn: TODAY }, 'usVisaExpiry'],
    [{ usVisaExpiry: '2027-05-01', permitFilingOn: '2027-13-01' }, 'permitFilingOn'],
  ])('refuses %o', (dates, field) => {
    expect.assertions(2);
    try {
      planMove({ ...dates, office: 'CALGARY' }, TODAY);
    } catch (error) {
      expect(error).toBeInstanceOf(PlanInputError);
      expect((error as PlanInputError).field).toBe(field);
    }
  });

  it('refuses an office MobSquad does not have', () => {
    expect(() =>
      planMove(
        // @ts-expect-error: testing input from outside the type system
        { usVisaExpiry: '2027-05-01', permitFilingOn: TODAY, office: 'MONTREAL' },
        TODAY,
      ),
    ).toThrow('Choose a MobSquad office.');
  });
});
