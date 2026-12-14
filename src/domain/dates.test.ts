import { describe, expect, it } from 'vitest';
import {
  addDays,
  daysBetween,
  formatDate,
  formatShortDate,
  isIsoDate,
  plural,
  todayIso,
} from './dates';

describe('dates', () => {
  it('accepts only real calendar dates', () => {
    expect(isIsoDate('2027-02-28')).toBe(true);
    expect(isIsoDate('2028-02-29')).toBe(true);
    expect(isIsoDate('2027-02-29')).toBe(false);
    expect(isIsoDate('2027-2-1')).toBe(false);
    expect(isIsoDate(20270201)).toBe(false);
  });

  it('adds and counts whole days across months, years and DST changes', () => {
    expect(addDays('2026-12-14', 56)).toBe('2027-02-08');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(daysBetween('2027-03-10', '2027-03-20')).toBe(10);
    expect(daysBetween('2027-02-14', '2027-02-01')).toBe(-13);
  });

  it('reads today in UTC', () => {
    expect(todayIso(new Date('2026-12-14T23:30:00-05:00'))).toBe('2026-12-15');
  });

  it('formats for people', () => {
    expect(formatDate('2027-01-04')).toBe('Jan 4, 2027');
    expect(formatShortDate('2027-01-04', 2027)).toBe('Jan 4');
    expect(formatShortDate('2027-01-04', 2026)).toBe('Jan 4, 2027');
    expect(plural(1, 'day')).toBe('1 day');
    expect(plural(13, 'day')).toBe('13 days');
  });

  it('refuses to do arithmetic on a non-date', () => {
    expect(() => addDays('soon', 1)).toThrow(RangeError);
  });
});
