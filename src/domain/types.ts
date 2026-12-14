import type { IsoDate } from './dates';

export const OFFICES = ['CALGARY', 'VANCOUVER', 'TORONTO', 'HALIFAX'] as const;
export type Office = (typeof OFFICES)[number];

export const OFFICE_NAMES: Record<Office, string> = {
  CALGARY: 'Calgary',
  VANCOUVER: 'Vancouver',
  TORONTO: 'Toronto',
  HALIFAX: 'Halifax',
};

export const STEP_KEYS = [
  'APPLICATION_RECEIVED',
  'VIDEO_INTERVIEW',
  'CODE_TEST',
  'JOINED_ROSTER',
  'PERMIT_FILED',
  'PERMIT_APPROVED',
  'LANDED',
  'FIRST_DAY',
  'PR_FILED',
  'PR_APPROVED',
] as const;
export type StepKey = (typeof STEP_KEYS)[number];

export type Verdict = 'COVERED' | 'TIGHT' | 'GAP';
export type StepStatus = 'DONE' | 'CURRENT' | 'UPCOMING';
export type DocumentStatus = 'ACCEPTED' | 'IN_REVIEW' | 'NEEDED';

export interface CompletedStep {
  step: StepKey;
  on: IsoDate;
}

export interface Note {
  id: string;
  on: IsoDate;
  author: string;
  text: string;
}

export interface MoveDocument {
  id: string;
  name: string;
  status: DocumentStatus;
  updatedOn: IsoDate | null;
  /** Name of the file the engineer sent, when they sent one through Move. */
  fileName: string | null;
}

/** What the store keeps for one engineer's move. Everything else is derived from it. */
export interface MoveRecord {
  id: string;
  client: string;
  engineerName: string;
  role: string;
  office: Office;
  visaType: string;
  usVisaExpiry: IsoDate;
  /** Planned filing date until the permit is filed, then the actual filing date. */
  permitFilingOn: IsoDate;
  /** In step order; always a prefix of STEP_KEYS. */
  completed: CompletedStep[];
  notes: Note[];
  documents: MoveDocument[];
  createdOn: IsoDate;
}

export interface PermitWindow {
  earliest: IsoDate;
  latest: IsoDate;
}

export interface Coverage {
  verdict: Verdict;
  /** Days between the date they can work from Canada and the US visa expiry. Negative is a gap. */
  marginDays: number;
  daysAtRisk: number;
  /** Latest date they can expect to work from Canada (the permit window's end, or the approval). */
  workFromCanadaBy: IsoDate;
  /** True once the permit is approved, so the date is real rather than projected. */
  confirmed: boolean;
}
