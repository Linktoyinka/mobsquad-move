import { addDays, type IsoDate } from './dates';
import { sortNotes, STANDARD_DOCUMENTS } from './moves';
import {
  STEP_KEYS,
  type DocumentStatus,
  type MoveDocument,
  type MoveRecord,
  type Note,
  type Office,
} from './types';

/** Sample client. Fictional, like every person in the demo. */
export const SAMPLE_CLIENT = 'Harbourline Payments';
/** The move the engineer view shows. */
export const ENGINEER_MOVE_ID = 'mv-priya-raman';

interface SeedSpec {
  id: string;
  engineerName: string;
  role: string;
  office: Office;
  visaType: string;
  /** Offsets in days from today. */
  expiry: number;
  filing: number;
  done: number[];
  notes: [number, 'MobSquad' | 'Harbourline Payments', string][];
  documents?: [DocumentStatus, number | null][];
}

const SPECS: SeedSpec[] = [
  {
    id: ENGINEER_MOVE_ID,
    engineerName: 'Priya Raman',
    role: 'Senior Android Engineer',
    office: 'TORONTO',
    visaType: 'H-1B',
    expiry: 71,
    filing: 9,
    done: [-34, -27, -21, -12],
    notes: [
      [-12, 'MobSquad', 'Joined the roster. Offer letter signed; permit package in preparation.'],
      [
        -5,
        'Harbourline Payments',
        'Priya leads the card-controls work on Android. We need her through the next release freeze.',
      ],
    ],
    documents: [
      ['ACCEPTED', -30],
      ['ACCEPTED', -28],
      ['ACCEPTED', -12],
      ['IN_REVIEW', -3],
      ['NEEDED', null],
      ['NEEDED', null],
    ],
  },
  {
    id: 'mv-mateo-alvarez',
    engineerName: 'Mateo Alvarez',
    role: 'Staff Backend Engineer, Go',
    office: 'VANCOUVER',
    visaType: 'H-1B',
    expiry: 38,
    filing: -12,
    done: [-61, -55, -50, -41, -12],
    notes: [
      [-12, 'MobSquad', 'Work permit application submitted. Biometrics booked for the same week.'],
      [
        -2,
        'Harbourline Payments',
        'Asked the ledger team to plan a remote handover in case the permit lands late.',
      ],
    ],
  },
  {
    id: 'mv-hyunwoo-baek',
    engineerName: 'Hyun-woo Baek',
    role: 'Data Engineer',
    office: 'CALGARY',
    visaType: 'L-1B',
    expiry: 142,
    filing: 20,
    done: [-9, -3],
    notes: [[-3, 'MobSquad', 'Video interview done. Code test invitation sent.']],
  },
  {
    id: 'mv-daniela-ferraz',
    engineerName: 'Daniela Ferraz',
    role: 'Frontend Engineer, React',
    office: 'HALIFAX',
    visaType: 'F-1 OPT (STEM)',
    expiry: 24,
    filing: -40,
    done: [-80, -74, -70, -60, -40],
    notes: [
      [-40, 'MobSquad', 'Work permit filed.'],
      [-6, 'MobSquad', 'Request for an updated employment letter answered within a day.'],
    ],
  },
  {
    id: 'mv-arjun-venkataraman',
    engineerName: 'Arjun Venkataraman',
    role: 'Site Reliability Engineer',
    office: 'CALGARY',
    visaType: 'H-1B',
    expiry: -40,
    filing: -130,
    done: [-170, -163, -158, -150, -130, -84, -75, -72],
    notes: [
      [
        -72,
        'Harbourline Payments',
        'First day at the Calgary office. Laptop and on-call access ready.',
      ],
      [-30, 'MobSquad', 'PR package started; waiting on one updated reference letter.'],
    ],
  },
  {
    id: 'mv-tomasz-wrobel',
    engineerName: 'Tomasz Wróbel',
    role: 'QA Automation Lead',
    office: 'TORONTO',
    visaType: 'H-1B',
    expiry: 19,
    filing: 16,
    done: [-4],
    notes: [
      [
        -4,
        'Harbourline Payments',
        'Referred by our QA director. His US visa ends soon, so this one needs to move fast.',
      ],
    ],
  },
];

function documentsFor(spec: SeedSpec, today: IsoDate): MoveDocument[] {
  const filed = spec.done.length > STEP_KEYS.indexOf('PERMIT_FILED');
  const received = filed ? STANDARD_DOCUMENTS.length : Math.min(spec.done.length, 4);
  return STANDARD_DOCUMENTS.map((name, i) => {
    const given = spec.documents?.[i];
    const status: DocumentStatus = given?.[0] ?? (i < received ? 'ACCEPTED' : 'NEEDED');
    const offset = given ? given[1] : i < received ? (spec.done[Math.min(i, 3)] ?? 0) : null;
    return {
      id: `${spec.id}-doc-${i + 1}`,
      name,
      status,
      updatedOn: offset === null ? null : addDays(today, offset),
      fileName: null,
    };
  });
}

/** Sample moves with every date relative to today, so the board always looks current. */
export function seedMoves(today: IsoDate): MoveRecord[] {
  return SPECS.map((spec) => {
    const notes: Note[] = spec.notes.map(([offset, author, text], i) => ({
      id: `${spec.id}-note-${i + 1}`,
      on: addDays(today, offset),
      author,
      text,
    }));
    return {
      id: spec.id,
      client: SAMPLE_CLIENT,
      engineerName: spec.engineerName,
      role: spec.role,
      office: spec.office,
      visaType: spec.visaType,
      usVisaExpiry: addDays(today, spec.expiry),
      permitFilingOn: addDays(today, spec.filing),
      completed: spec.done.map((offset, i) => ({
        step: STEP_KEYS[i]!,
        on: addDays(today, offset),
      })),
      notes: sortNotes(notes),
      documents: documentsFor(spec, today),
      createdOn: addDays(today, spec.done[0] ?? 0),
    };
  });
}
