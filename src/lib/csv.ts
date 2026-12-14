import type { IsoDate } from '@/domain/dates';
import { coverageFor, currentStep, STEP_LABELS, windowFor } from '@/domain/moves';
import { OFFICE_NAMES, type MoveRecord } from '@/domain/types';

const VERDICT_TEXT = { COVERED: 'Covered', TIGHT: 'Tight', GAP: 'Gap' } as const;

const HEADER = [
  'Engineer',
  'Role',
  'Office',
  'US visa',
  'US visa expires',
  'Current step',
  'Permit filing date',
  'Permit filed',
  'Permit window from',
  'Permit window to',
  'Coverage',
  'Margin (days)',
  'Days at risk',
];

/** RFC 4180 quoting, plus a guard against spreadsheet formula injection. */
export function csvCell(value: string | number | boolean): string {
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text) && typeof value === 'string') text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function movesToCsv(moves: MoveRecord[], today: IsoDate): string {
  const rows = [...moves]
    .sort((a, b) => a.usVisaExpiry.localeCompare(b.usVisaExpiry))
    .map((m) => {
      const coverage = coverageFor(m, today);
      const window = windowFor(m, today);
      const step = currentStep(m);
      const filed = m.completed.some((c) => c.step === 'PERMIT_FILED');
      return [
        m.engineerName,
        m.role,
        OFFICE_NAMES[m.office],
        m.visaType,
        m.usVisaExpiry,
        step ? STEP_LABELS[step] : 'Complete',
        m.permitFilingOn,
        filed ? 'yes' : 'planned',
        window.earliest,
        window.latest,
        VERDICT_TEXT[coverage.verdict],
        coverage.marginDays,
        coverage.daysAtRisk,
      ];
    });
  return [HEADER, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
