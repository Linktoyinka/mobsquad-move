import { addDays, daysBetween, isIsoDate, laterOf, type IsoDate } from './dates';
import { permitWindow, verdictFor } from './planner';
import {
  OFFICES,
  STEP_KEYS,
  type Coverage,
  type MoveDocument,
  type MoveRecord,
  type Note,
  type Office,
  type PermitWindow,
  type StepKey,
  type StepStatus,
} from './types';

export const STEP_LABELS: Record<StepKey, string> = {
  APPLICATION_RECEIVED: 'Application received',
  VIDEO_INTERVIEW: 'Video interview',
  CODE_TEST: 'Code test',
  JOINED_ROSTER: 'Joined roster',
  PERMIT_FILED: 'Work permit filed',
  PERMIT_APPROVED: 'Work permit approved',
  LANDED: 'Landed in Canada',
  FIRST_DAY: 'First day at the office',
  PR_FILED: 'PR filed',
  PR_APPROVED: 'PR approved',
};

/** Typical days from the previous step, used to project dates for steps not done yet. */
const TYPICAL_GAP: Record<StepKey, number> = {
  APPLICATION_RECEIVED: 0,
  VIDEO_INTERVIEW: 6,
  CODE_TEST: 5,
  JOINED_ROSTER: 7,
  PERMIT_FILED: 0,
  PERMIT_APPROVED: 0,
  LANDED: 10,
  FIRST_DAY: 3,
  PR_FILED: 90,
  // Permanent residence takes about two years from arrival; counted from the first day.
  PR_APPROVED: 640,
};

export interface Step {
  key: StepKey;
  label: string;
  status: StepStatus;
  doneOn: IsoDate | null;
  /** Projected date for steps not done yet. */
  targetOn: IsoDate | null;
}

export class MoveRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MoveRuleError';
  }
}

export function isFiled(rec: MoveRecord): boolean {
  return rec.completed.some((c) => c.step === 'PERMIT_FILED');
}

export function doneOn(rec: MoveRecord, step: StepKey): IsoDate | null {
  return rec.completed.find((c) => c.step === step)?.on ?? null;
}

/** The filing date the projection runs from: a planned date can't be earlier than today. */
export function effectiveFilingOn(rec: MoveRecord, today: IsoDate): IsoDate {
  return isFiled(rec) ? rec.permitFilingOn : laterOf(rec.permitFilingOn, today);
}

export function windowFor(rec: MoveRecord, today: IsoDate): PermitWindow {
  return permitWindow(effectiveFilingOn(rec, today));
}

export function currentStep(rec: MoveRecord): StepKey | null {
  return STEP_KEYS[rec.completed.length] ?? null;
}

export function projectSteps(rec: MoveRecord, today: IsoDate): Step[] {
  const window = windowFor(rec, today);
  const current = currentStep(rec);
  const filing = effectiveFilingOn(rec, today);
  const filingIndex = STEP_KEYS.indexOf('PERMIT_FILED');
  let previous: IsoDate = rec.createdOn;
  return STEP_KEYS.map((key, index) => {
    const done = doneOn(rec, key);
    if (done) {
      previous = done;
      return { key, label: STEP_LABELS[key], status: 'DONE', doneOn: done, targetOn: null };
    }
    let target: IsoDate;
    if (key === 'PERMIT_FILED') target = filing;
    else if (key === 'PERMIT_APPROVED') target = window.latest;
    else target = addDays(previous, TYPICAL_GAP[key]);
    // Vetting has to finish by the planned filing date, so it is squeezed in before it.
    if (index < filingIndex && target > filing) target = filing;
    target = laterOf(laterOf(target, today), previous);
    previous = target;
    return {
      key,
      label: STEP_LABELS[key],
      status: key === current ? 'CURRENT' : 'UPCOMING',
      doneOn: null,
      targetOn: target,
    };
  });
}

/** Compares the US visa expiry with the date the engineer can work from Canada. */
export function coverageFor(rec: MoveRecord, today: IsoDate): Coverage {
  const approved = doneOn(rec, 'PERMIT_APPROVED');
  if (approved) {
    const margin = daysBetween(approved, rec.usVisaExpiry);
    return {
      verdict: margin < 0 ? 'GAP' : 'COVERED',
      marginDays: margin,
      daysAtRisk: Math.max(0, -margin),
      workFromCanadaBy: approved,
      confirmed: true,
    };
  }
  const window = windowFor(rec, today);
  const margin = daysBetween(window.latest, rec.usVisaExpiry);
  return {
    verdict: verdictFor(margin),
    marginDays: margin,
    daysAtRisk: Math.max(0, -margin),
    workFromCanadaBy: window.latest,
    confirmed: false,
  };
}

/** Steps happen in order: only the current step can be marked done. */
export function markStepDone(rec: MoveRecord, step: StepKey, today: IsoDate): MoveRecord {
  const current = currentStep(rec);
  if (current === null) throw new MoveRuleError('Every step of this move is already done.');
  if (step !== current) {
    throw new MoveRuleError(
      `${STEP_LABELS[step]} can't be marked done yet: ${STEP_LABELS[current]} comes first.`,
    );
  }
  return {
    ...rec,
    permitFilingOn: step === 'PERMIT_FILED' ? today : rec.permitFilingOn,
    completed: [...rec.completed, { step, on: today }],
  };
}

export const NOTE_MAX_LENGTH = 500;

export function addNote(
  rec: MoveRecord,
  note: { id: string; text: string; on: IsoDate; author: string },
): MoveRecord {
  const text = note.text.trim();
  if (!text) throw new MoveRuleError('Write something before adding the note.');
  if (text.length > NOTE_MAX_LENGTH) {
    throw new MoveRuleError(`Keep notes under ${NOTE_MAX_LENGTH} characters.`);
  }
  if (!isIsoDate(note.on)) throw new MoveRuleError('Give the note a valid date.');
  const added: Note = { id: note.id, on: note.on, author: note.author, text };
  return { ...rec, notes: sortNotes([...rec.notes, added]) };
}

/** Newest first; notes on the same day keep the order they were added in, latest on top. */
export function sortNotes(notes: Note[]): Note[] {
  return notes
    .map((n, i) => ({ n, i }))
    .sort((a, b) => (a.n.on === b.n.on ? b.i - a.i : a.n.on < b.n.on ? 1 : -1))
    .map(({ n }) => n);
}

export const STANDARD_DOCUMENTS = [
  'Passport photo page',
  'Degree certificate',
  'MobSquad offer letter',
  'Current US visa approval notice',
  'Police certificate',
  'Digital passport photo',
] as const;

export function standardDocuments(prefix: string): MoveDocument[] {
  return STANDARD_DOCUMENTS.map((name, i) => ({
    id: `${prefix}-doc-${i + 1}`,
    name,
    status: 'NEEDED',
    updatedOn: null,
    fileName: null,
  }));
}

export const FILE_NAME_MAX = 120;

/** The engineer sends a needed document; it waits for review. Only the file name is kept. */
export function submitDocument(
  rec: MoveRecord,
  documentId: string,
  fileName: string,
  today: IsoDate,
): MoveRecord {
  const doc = rec.documents.find((d) => d.id === documentId);
  if (!doc) throw new MoveRuleError('That document is not part of this move.');
  if (doc.status === 'ACCEPTED') throw new MoveRuleError(`${doc.name} is already accepted.`);
  // Keep only the last path segment: browsers may report a fake "C:\fakepath\" prefix.
  const name = fileName.split(/[\\/]/).pop()!.trim().slice(0, FILE_NAME_MAX);
  if (!name) throw new MoveRuleError('Choose a file to send.');
  return {
    ...rec,
    documents: rec.documents.map((d) =>
      d.id === documentId ? { ...d, status: 'IN_REVIEW', updatedOn: today, fileName: name } : d,
    ),
  };
}

export interface NewMoveInput {
  engineerName: string;
  role: string;
  visaType: string;
  usVisaExpiry: IsoDate;
  permitFilingOn: IsoDate;
  office: Office;
}

export function createMove(
  input: NewMoveInput,
  ctx: { id: string; client: string; today: IsoDate },
): MoveRecord {
  const engineerName = input.engineerName.trim();
  const role = input.role.trim();
  const visaType = input.visaType.trim();
  if (!engineerName) throw new MoveRuleError("Add the engineer's name.");
  if (!role) throw new MoveRuleError("Add the engineer's role.");
  if (!visaType) throw new MoveRuleError('Add the current US visa type.');
  if (!OFFICES.includes(input.office)) throw new MoveRuleError('Choose a MobSquad office.');
  if (!isIsoDate(input.usVisaExpiry) || !isIsoDate(input.permitFilingOn)) {
    throw new MoveRuleError('Both dates have to be valid dates.');
  }
  return {
    id: ctx.id,
    client: ctx.client,
    engineerName: engineerName.slice(0, 80),
    role: role.slice(0, 80),
    office: input.office,
    visaType: visaType.slice(0, 24),
    usVisaExpiry: input.usVisaExpiry,
    permitFilingOn: input.permitFilingOn,
    completed: [{ step: 'APPLICATION_RECEIVED', on: ctx.today }],
    notes: [],
    documents: standardDocuments(ctx.id),
    createdOn: ctx.today,
  };
}
