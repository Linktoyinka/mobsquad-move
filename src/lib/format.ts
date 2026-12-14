import { daysBetween, formatDate, formatShortDate, plural } from '@/domain/dates';
import type { Verdict } from '@/domain/types';
import type { CoverageView, MoveSummary, StepView } from '@/graphql/operations';

export const VERDICT_LABEL: Record<Verdict, string> = {
  GAP: 'Gap',
  TIGHT: 'Tight',
  COVERED: 'Covered',
};

export function relativeDays(date: string, today: string): string {
  const days = daysBetween(today, date);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === -1) return 'yesterday';
  return days > 0 ? `in ${plural(days, 'day')}` : `${plural(-days, 'day')} ago`;
}

/** "Jan 2" this year, "Jan 2, 2028" otherwise. */
export function shortDate(date: string, today: string): string {
  return formatShortDate(date, Number(today.slice(0, 4)));
}

/** "Jan 13 to Jan 27, 2027", or with both years when they differ. */
export function dateRange(from: string, to: string, today: string, joiner = 'to'): string {
  const start =
    from.slice(0, 4) === to.slice(0, 4)
      ? formatShortDate(from, Number(from.slice(0, 4)))
      : shortDate(from, today);
  return `${start} ${joiner} ${shortDate(to, today)}`;
}

/** The second line under a verdict, in the board and in the detail. */
export function coverageDetail(c: CoverageView, today: string): string {
  if (c.confirmed) {
    return c.marginDays >= 0
      ? `Approved ${shortDate(c.workFromCanadaBy, today)}, ${plural(c.marginDays, 'day')} early`
      : `Permit approved ${plural(-c.marginDays, 'day')} after the US visa ended`;
  }
  if (c.verdict === 'GAP') return `${plural(c.daysAtRisk, 'day')} at risk`;
  return `${plural(c.marginDays, 'day')} to spare`;
}

/** One plain sentence for the top of a move. */
export function coverageSentence(m: MoveSummary, today: string): string {
  const c = m.coverage;
  const expiry = formatDate(m.usStatus.expiresOn);
  if (c.confirmed) {
    return c.marginDays >= 0
      ? `The work permit was approved on ${formatDate(c.workFromCanadaBy)}, ${plural(c.marginDays, 'day')} before the ${m.usStatus.visaType} ${m.usStatus.expired ? 'ended' : 'ends'}.`
      : `The work permit came ${plural(-c.marginDays, 'day')} after the ${m.usStatus.visaType} ended on ${expiry}.`;
  }
  const window = dateRange(m.permitWindow.earliest, m.permitWindow.latest, today, 'and');
  const filing = m.permitFiled
    ? `Filed ${formatDate(m.permitFilingOn)}`
    : `If it's filed on ${formatDate(m.permitFilingOn)}`;
  if (c.verdict === 'GAP') {
    return `${filing}, the permit arrives between ${window}. The ${m.usStatus.visaType} ends ${expiry}, so up to ${plural(c.daysAtRisk, 'day')} have no cover.`;
  }
  return `${filing}, the permit arrives between ${window}, ${plural(c.marginDays, 'day')} before the ${m.usStatus.visaType} ends on ${expiry}.`;
}

export function stepDateText(step: StepView, today: string, window?: MoveSummary['permitWindow']) {
  if (step.doneOn) return `Done ${shortDate(step.doneOn, today)}`;
  if (!step.targetOn) return '';
  if (step.key === 'PERMIT_APPROVED' && window) {
    return `Expected ${dateRange(window.earliest, window.latest, today)}`;
  }
  if (step.key === 'PR_APPROVED')
    return `About two years after arrival, around ${shortDate(step.targetOn, today)}`;
  if (step.targetOn === today) return step.status === 'CURRENT' ? 'Due today' : 'Projected today';
  return `${step.status === 'CURRENT' ? 'Due' : 'Projected'} ${shortDate(step.targetOn, today)}`;
}

/** The short form for a board row: "due Dec 23", "expected by Jan 27". */
export function stepDueShort(
  step: StepView,
  today: string,
  window?: MoveSummary['permitWindow'],
): string {
  if (!step.targetOn) return '';
  if (step.key === 'PERMIT_APPROVED' && window)
    return `expected by ${shortDate(window.latest, today)}`;
  if (step.key === 'PR_APPROVED') return `around ${shortDate(step.targetOn, today)}`;
  if (step.targetOn === today) return 'due today';
  return `due ${shortDate(step.targetOn, today)}`;
}
