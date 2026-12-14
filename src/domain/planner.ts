import { addDays, daysBetween, formatDate, isIsoDate, plural, type IsoDate } from './dates';
import { OFFICE_NAMES, OFFICES, type Office, type PermitWindow, type Verdict } from './types';

/** MobSquad's published turnaround for a Canadian work permit: about six to eight weeks. */
export const PERMIT_MIN_DAYS = 6 * 7;
export const PERMIT_MAX_DAYS = 8 * 7;
/** Under two weeks between the permit and the US visa expiry is too close to rely on. */
export const TIGHT_MARGIN_DAYS = 14;

export interface PlanInput {
  usVisaExpiry: IsoDate;
  permitFilingOn: IsoDate;
  office: Office;
}

export interface Plan extends PlanInput {
  window: PermitWindow;
  /** The last filing date that still gets the permit in before expiry at eight weeks. */
  latestSafeFilingOn: IsoDate;
  /** US visa expiry minus the end of the permit window. Negative means a gap. */
  marginDays: number;
  daysAtRisk: number;
  verdict: Verdict;
  recommendation: string;
}

export class PlanInputError extends Error {
  constructor(
    message: string,
    readonly field: keyof PlanInput,
  ) {
    super(message);
    this.name = 'PlanInputError';
  }
}

export function permitWindow(filingOn: IsoDate): PermitWindow {
  return {
    earliest: addDays(filingOn, PERMIT_MIN_DAYS),
    latest: addDays(filingOn, PERMIT_MAX_DAYS),
  };
}

export function verdictFor(marginDays: number): Verdict {
  if (marginDays < 0) return 'GAP';
  if (marginDays < TIGHT_MARGIN_DAYS) return 'TIGHT';
  return 'COVERED';
}

function validate(input: PlanInput, today: IsoDate): void {
  if (!isIsoDate(input.usVisaExpiry)) {
    throw new PlanInputError('Enter the US visa expiry as a date.', 'usVisaExpiry');
  }
  if (!isIsoDate(input.permitFilingOn)) {
    throw new PlanInputError('Enter the filing date as a date.', 'permitFilingOn');
  }
  if (!OFFICES.includes(input.office)) {
    throw new PlanInputError('Choose a MobSquad office.', 'office');
  }
  if (input.usVisaExpiry <= today) {
    throw new PlanInputError('The US visa expiry has to be after today.', 'usVisaExpiry');
  }
  if (input.permitFilingOn < today) {
    throw new PlanInputError('The filing date cannot be in the past.', 'permitFilingOn');
  }
}

function recommend(
  input: PlanInput,
  window: PermitWindow,
  margin: number,
  latestSafe: IsoDate,
  today: IsoDate,
): string {
  const office = OFFICE_NAMES[input.office];
  const verdict = verdictFor(margin);

  if (verdict === 'COVERED') {
    return `Filing on ${formatDate(input.permitFilingOn)} has the permit in by ${formatDate(window.latest)} at the latest, ${plural(margin, 'day')} before the US visa ends, so the ${office} start can be planned now.`;
  }

  if (verdict === 'TIGHT') {
    const comfortable = addDays(latestSafe, -TIGHT_MARGIN_DAYS);
    if (comfortable >= today) {
      return `Only ${plural(margin, 'day')} to spare if the permit takes the full eight weeks; file by ${formatDate(comfortable)} to keep a two-week buffer.`;
    }
    return `Only ${plural(margin, 'day')} to spare and no earlier date gives a two-week buffer, so file today and agree remote cover for the last ${plural(TIGHT_MARGIN_DAYS - margin, 'day')} before ${formatDate(input.usVisaExpiry)}.`;
  }

  const risk = -margin;
  if (latestSafe >= today) {
    return `The permit could arrive ${plural(risk, 'day')} after the US visa ends; file by ${formatDate(latestSafe)} instead of ${formatDate(input.permitFilingOn)} to close the gap.`;
  }
  const filingToday = permitWindow(today);
  const riskToday = daysBetween(input.usVisaExpiry, filingToday.latest);
  return `Even filing today leaves up to ${plural(riskToday, 'day')} without a valid permit, so plan cover from ${formatDate(input.usVisaExpiry)} to ${formatDate(filingToday.latest)} now.`;
}

/** The gap planner: when can the engineer work from Canada, and does that beat the US visa expiry? */
export function planMove(input: PlanInput, today: IsoDate): Plan {
  validate(input, today);
  const window = permitWindow(input.permitFilingOn);
  const marginDays = daysBetween(window.latest, input.usVisaExpiry);
  const latestSafeFilingOn = addDays(input.usVisaExpiry, -PERMIT_MAX_DAYS);
  return {
    ...input,
    window,
    latestSafeFilingOn,
    marginDays,
    daysAtRisk: Math.max(0, -marginDays),
    verdict: verdictFor(marginDays),
    recommendation: recommend(input, window, marginDays, latestSafeFilingOn, today),
  };
}
