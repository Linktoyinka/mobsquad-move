import { describe, expect, it } from 'vitest';
import type { CoverageView } from '@/graphql/operations';
import { coverageDetail, dateRange, relativeDays, stepDueShort } from './format';

const TODAY = '2026-12-14';

describe('format', () => {
  it('says how far away a date is', () => {
    expect(relativeDays('2026-12-14', TODAY)).toBe('today');
    expect(relativeDays('2026-12-15', TODAY)).toBe('tomorrow');
    expect(relativeDays('2027-01-02', TODAY)).toBe('in 19 days');
    expect(relativeDays('2026-12-10', TODAY)).toBe('4 days ago');
  });

  it('writes the year once in a range within one year', () => {
    expect(dateRange('2027-01-13', '2027-01-27', TODAY)).toBe('Jan 13 to Jan 27, 2027');
    expect(dateRange('2026-12-16', '2026-12-30', TODAY)).toBe('Dec 16 to Dec 30');
    expect(dateRange('2026-12-20', '2027-01-03', TODAY)).toBe('Dec 20 to Jan 3, 2027');
  });

  it('describes coverage in a few words', () => {
    const base: CoverageView = {
      verdict: 'GAP',
      marginDays: -6,
      daysAtRisk: 6,
      workFromCanadaBy: '2027-01-27',
      confirmed: false,
    };
    expect(coverageDetail(base, TODAY)).toBe('6 days at risk');
    expect(coverageDetail({ ...base, verdict: 'TIGHT', marginDays: 1, daysAtRisk: 0 }, TODAY)).toBe(
      '1 day to spare',
    );
    expect(
      coverageDetail(
        {
          ...base,
          verdict: 'COVERED',
          marginDays: 44,
          daysAtRisk: 0,
          workFromCanadaBy: '2026-09-21',
          confirmed: true,
        },
        TODAY,
      ),
    ).toBe('Approved Sep 21, 44 days early');
  });

  it('keeps board step dates short and correctly cased', () => {
    const step = {
      key: 'PERMIT_FILED' as const,
      label: 'Work permit filed',
      status: 'CURRENT' as const,
      doneOn: null,
      targetOn: '2026-12-23',
    };
    expect(stepDueShort(step, TODAY)).toBe('due Dec 23');
    expect(stepDueShort({ ...step, targetOn: TODAY }, TODAY)).toBe('due today');
    expect(
      stepDueShort({ ...step, key: 'PERMIT_APPROVED' }, TODAY, {
        earliest: '2027-01-13',
        latest: '2027-01-27',
      }),
    ).toBe('expected by Jan 27, 2027');
  });
});
