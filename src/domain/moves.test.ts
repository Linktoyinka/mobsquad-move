import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import {
  addNote,
  coverageFor,
  createMove,
  currentStep,
  markStepDone,
  MoveRuleError,
  projectSteps,
  submitDocument,
  windowFor,
} from './moves';
import { ENGINEER_MOVE_ID, seedMoves } from './seed';
import type { MoveRecord } from './types';

const TODAY = '2026-12-14';
const seed = seedMoves(TODAY);
const byId = (id: string) => seed.find((m) => m.id === id)!;
const priya = byId(ENGINEER_MOVE_ID);

describe('sample data', () => {
  it('has six engineers for one client, two of each verdict, across offices', () => {
    expect(seed).toHaveLength(6);
    expect(new Set(seed.map((m) => m.client)).size).toBe(1);
    const verdicts = seed.map((m) => coverageFor(m, TODAY).verdict).sort();
    expect(verdicts).toEqual(['COVERED', 'COVERED', 'GAP', 'GAP', 'TIGHT', 'TIGHT']);
    expect(new Set(seed.map((m) => m.office)).size).toBe(4);
  });

  it('moves with today, so the board always looks current', () => {
    const later = seedMoves('2027-06-01').find((m) => m.id === ENGINEER_MOVE_ID)!;
    expect(later.usVisaExpiry).toBe(addDays('2027-06-01', 71));
    const { workFromCanadaBy: _a, ...laterCoverage } = coverageFor(later, '2027-06-01');
    const { workFromCanadaBy: _b, ...nowCoverage } = coverageFor(priya, TODAY);
    expect(laterCoverage).toEqual(nowCoverage);
  });
});

describe('projectSteps', () => {
  it('marks done steps, the current step and projected dates for the rest', () => {
    const steps = projectSteps(priya, TODAY);
    expect(steps.map((s) => s.status)).toEqual([
      'DONE',
      'DONE',
      'DONE',
      'DONE',
      'CURRENT',
      'UPCOMING',
      'UPCOMING',
      'UPCOMING',
      'UPCOMING',
      'UPCOMING',
    ]);
    expect(steps[3]).toMatchObject({ doneOn: '2026-12-02', targetOn: null });
    expect(steps[4]).toMatchObject({ key: 'PERMIT_FILED', targetOn: '2026-12-23' });
    expect(steps[5]).toMatchObject({ key: 'PERMIT_APPROVED', targetOn: '2027-02-17' });
    expect(steps[6]!.targetOn).toBe('2027-02-27');
    expect(steps[7]!.targetOn).toBe('2027-03-02');
  });

  it('never projects a step earlier than the one before it or earlier than today', () => {
    for (const move of seed) {
      const dates = projectSteps(move, TODAY).map((s) => s.doneOn ?? s.targetOn!);
      expect([...dates].sort()).toEqual(dates);
      projectSteps(move, TODAY)
        .filter((s) => s.targetOn)
        .forEach((s) => expect(s.targetOn! >= TODAY).toBe(true));
    }
  });

  it('squeezes vetting in before a planned filing date', () => {
    const tomasz = byId('mv-tomasz-wrobel');
    const steps = projectSteps(tomasz, TODAY);
    const filing = steps.find((s) => s.key === 'PERMIT_FILED')!.targetOn!;
    expect(steps.find((s) => s.key === 'JOINED_ROSTER')!.targetOn! <= filing).toBe(true);
  });

  it('puts PR approval about two years after arrival', () => {
    const steps = projectSteps(byId('mv-arjun-venkataraman'), TODAY);
    const firstDay = steps.find((s) => s.key === 'FIRST_DAY')!.doneOn!;
    const pr = steps.find((s) => s.key === 'PR_APPROVED')!.targetOn!;
    const years = (Date.parse(pr) - Date.parse(firstDay)) / (365 * 86_400_000);
    expect(years).toBeGreaterThan(1.8);
    expect(years).toBeLessThan(2.2);
  });
});

describe('coverage', () => {
  it('counts the days at risk when the permit window ends after the US visa', () => {
    expect(coverageFor(byId('mv-mateo-alvarez'), TODAY)).toEqual({
      verdict: 'GAP',
      marginDays: -6,
      daysAtRisk: 6,
      workFromCanadaBy: '2027-01-27',
      confirmed: false,
    });
  });

  it('uses the real approval date once the permit is approved', () => {
    const arjun = coverageFor(byId('mv-arjun-venkataraman'), TODAY);
    expect(arjun).toMatchObject({ verdict: 'COVERED', marginDays: 44, confirmed: true });
  });

  it('slides a missed planned filing date to today', () => {
    const slipped: MoveRecord = { ...priya, permitFilingOn: addDays(TODAY, -10) };
    expect(windowFor(slipped, TODAY).latest).toBe(addDays(TODAY, 56));
  });
});

describe('markStepDone', () => {
  it('completes the current step today', () => {
    const next = markStepDone(priya, 'PERMIT_FILED', TODAY);
    expect(currentStep(next)).toBe('PERMIT_APPROVED');
    expect(next.completed.at(-1)).toEqual({ step: 'PERMIT_FILED', on: TODAY });
    // Filing today instead of in nine days pulls the whole window in.
    expect(next.permitFilingOn).toBe(TODAY);
    expect(coverageFor(next, TODAY).marginDays).toBe(15);
    expect(coverageFor(next, TODAY).verdict).toBe('COVERED');
  });

  it('keeps steps in order', () => {
    expect(() => markStepDone(priya, 'LANDED', TODAY)).toThrow(
      "Landed in Canada can't be marked done yet: Work permit filed comes first.",
    );
  });

  it('refuses once every step is done', () => {
    let move = byId('mv-arjun-venkataraman');
    while (currentStep(move)) move = markStepDone(move, currentStep(move)!, TODAY);
    expect(() => markStepDone(move, 'PR_APPROVED', TODAY)).toThrow(MoveRuleError);
  });

  it('does not change the original record', () => {
    markStepDone(priya, 'PERMIT_FILED', TODAY);
    expect(currentStep(priya)).toBe('PERMIT_FILED');
  });
});

describe('addNote', () => {
  const note = { id: 'n1', on: TODAY, author: 'Harbourline Payments', text: '  Laptop shipped.  ' };

  it('trims and files notes newest first', () => {
    const next = addNote(priya, note);
    expect(next.notes[0]).toEqual({ ...note, text: 'Laptop shipped.' });
    const older = addNote(next, { ...note, id: 'n2', on: '2026-01-01' });
    expect(older.notes.at(-1)!.id).toBe('n2');
  });

  it('puts the latest note on top when two share a date', () => {
    const one = addNote(priya, note);
    const two = addNote(one, { ...note, id: 'n2', text: 'Second' });
    expect(two.notes.slice(0, 2).map((n) => n.id)).toEqual(['n2', 'n1']);
  });

  it('refuses empty, overlong and undated notes', () => {
    expect(() => addNote(priya, { ...note, text: '   ' })).toThrow(MoveRuleError);
    expect(() => addNote(priya, { ...note, text: 'x'.repeat(501) })).toThrow(MoveRuleError);
    expect(() => addNote(priya, { ...note, on: 'tomorrow' })).toThrow(MoveRuleError);
  });
});

describe('createMove', () => {
  const input = {
    engineerName: ' Ines Carvalho ',
    role: 'iOS Engineer',
    visaType: 'H-1B',
    usVisaExpiry: '2027-05-01',
    permitFilingOn: '2027-01-05',
    office: 'HALIFAX' as const,
  };

  it('starts a move at Application received with every document still needed', () => {
    const move = createMove(input, { id: 'mv-x', client: 'Harbourline Payments', today: TODAY });
    expect(move.engineerName).toBe('Ines Carvalho');
    expect(move.completed).toEqual([{ step: 'APPLICATION_RECEIVED', on: TODAY }]);
    expect(currentStep(move)).toBe('VIDEO_INTERVIEW');
    expect(move.documents.every((d) => d.status === 'NEEDED')).toBe(true);
  });

  it('needs a name, a role and a visa type', () => {
    const ctx = { id: 'mv-x', client: 'c', today: TODAY };
    expect(() => createMove({ ...input, engineerName: ' ' }, ctx)).toThrow(
      "Add the engineer's name.",
    );
    expect(() => createMove({ ...input, role: '' }, ctx)).toThrow("Add the engineer's role.");
    expect(() => createMove({ ...input, visaType: '' }, ctx)).toThrow(
      'Add the current US visa type.',
    );
  });
});

describe('submitDocument', () => {
  const police = priya.documents.find((d) => d.name === 'Police certificate')!;

  it('puts a needed document in review with just the file name', () => {
    const next = submitDocument(priya, police.id, 'C:\\fakepath\\police.pdf', TODAY);
    expect(next.documents.find((d) => d.id === police.id)).toMatchObject({
      status: 'IN_REVIEW',
      updatedOn: TODAY,
      fileName: 'police.pdf',
    });
  });

  it('refuses accepted, unknown and nameless documents', () => {
    const accepted = priya.documents.find((d) => d.status === 'ACCEPTED')!;
    expect(() => submitDocument(priya, accepted.id, 'a.pdf', TODAY)).toThrow('already accepted');
    expect(() => submitDocument(priya, 'nope', 'a.pdf', TODAY)).toThrow(MoveRuleError);
    expect(() => submitDocument(priya, police.id, '  ', TODAY)).toThrow('Choose a file to send.');
  });
});
