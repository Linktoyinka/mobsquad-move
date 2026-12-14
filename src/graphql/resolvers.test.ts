// @vitest-environment node
import assert from 'node:assert';
import { beforeEach, describe, expect, it } from 'vitest';
import { ENGINEER_MOVE_ID, seedMoves } from '@/domain/seed';
import { MemoryMoveRepository } from '@/server/memory-repository';
import { createApolloServer, createContext } from './server';

const TODAY = '2026-12-14';

let repo: MemoryMoveRepository;
const server = createApolloServer();

beforeEach(() => {
  repo = MemoryMoveRepository.seeded(seedMoves, TODAY);
});

/** Runs one operation through the real Apollo Server, schema and resolvers. */
async function run<T = Record<string, unknown>>(
  query: string,
  variables?: Record<string, unknown>,
) {
  const response = await server.executeOperation<T>(
    { query, variables },
    { contextValue: createContext(repo, TODAY) },
  );
  assert(response.body.kind === 'single');
  return response.body.singleResult;
}

const BOARD = /* GraphQL */ `
  query Board($filter: MoveFilter, $sort: MoveSort) {
    today
    moves(filter: $filter, sort: $sort) {
      id
      engineer {
        name
      }
      office
      usStatus {
        visaType
        expiresOn
        expired
      }
      currentStep {
        key
        label
      }
      coverage {
        verdict
        marginDays
        daysAtRisk
      }
    }
  }
`;

type Board = {
  today: string;
  moves: {
    id: string;
    engineer: { name: string };
    office: string;
    usStatus: { expiresOn: string; expired: boolean };
    currentStep: { key: string } | null;
    coverage: { verdict: string; marginDays: number; daysAtRisk: number };
  }[];
};

describe('Query', () => {
  it('returns the board sorted by US visa expiry, soonest first', async () => {
    const { data, errors } = await run<Board>(BOARD);
    expect(errors).toBeUndefined();
    expect(data!.today).toBe(TODAY);
    const expiries = data!.moves.map((m) => m.usStatus.expiresOn);
    expect(expiries).toEqual([...expiries].sort());
    expect(data!.moves[0]!.usStatus.expired).toBe(true);
  });

  it('sorts latest first on request', async () => {
    const { data } = await run<Board>(BOARD, { sort: 'EXPIRY_DESC' });
    expect(data!.moves[0]!.engineer.name).toBe('Hyun-woo Baek');
  });

  it('filters by verdict and by office', async () => {
    const gaps = await run<Board>(BOARD, { filter: { verdict: 'GAP' } });
    expect(gaps.data!.moves.map((m) => [m.engineer.name, m.coverage.daysAtRisk])).toEqual([
      ['Tomasz Wróbel', 53],
      ['Mateo Alvarez', 6],
    ]);
    const calgary = await run<Board>(BOARD, { filter: { office: 'CALGARY' } });
    expect(calgary.data!.moves.every((m) => m.office === 'CALGARY')).toBe(true);
    expect(calgary.data!.moves).toHaveLength(2);
  });

  it('loads one move with its timeline, notes and documents', async () => {
    const { data } = await run<{
      move: { steps: { status: string }[]; notes: { author: string }[]; documents: unknown[] };
    }>(
      `query ($id: ID!) { move(id: $id) {
        steps { key status doneOn targetOn }
        notes { id on author text }
        documents { id name status updatedOn }
        permitWindow { earliest latest }
      } }`,
      { id: ENGINEER_MOVE_ID },
    );
    expect(data!.move.steps).toHaveLength(10);
    expect(data!.move.notes[0]!.author).toBe('Harbourline Payments');
    expect(data!.move.documents).toHaveLength(6);
  });

  it('returns null for an unknown move', async () => {
    const { data } = await run<{ move: null }>(`{ move(id: "mv-nobody") { id } }`);
    expect(data!.move).toBeNull();
  });

  it('gives the engineer their own move', async () => {
    const { data } = await run<{ myMove: { engineer: { name: string } } }>(
      `{ myMove { engineer { name } currentStep { label targetOn } } }`,
    );
    expect(data!.myMove.engineer.name).toBe('Priya Raman');
  });

  it('plans a move on the server', async () => {
    const { data } = await run<{ planMove: Record<string, unknown> }>(
      `query ($input: PlanInput!) { planMove(input: $input) {
        window { earliest latest } latestSafeFilingOn marginDays daysAtRisk verdict recommendation
      } }`,
      { input: { usVisaExpiry: '2027-04-01', permitFilingOn: '2027-02-20', office: 'VANCOUVER' } },
    );
    expect(data!.planMove).toMatchObject({
      window: { earliest: '2027-04-03', latest: '2027-04-17' },
      latestSafeFilingOn: '2027-02-04',
      verdict: 'GAP',
      daysAtRisk: 16,
    });
  });

  it('explains a refused plan as a user error', async () => {
    const { errors } = await run(
      `{ planMove(input: { usVisaExpiry: "2026-12-01", permitFilingOn: "2026-12-20", office: TORONTO }) { verdict } }`,
    );
    expect(errors?.[0]).toMatchObject({
      message: 'The US visa expiry has to be after today.',
      extensions: { code: 'BAD_USER_INPUT', field: 'usVisaExpiry' },
    });
  });

  it('rejects a malformed date at the scalar', async () => {
    const { errors } = await run(
      `query ($input: PlanInput!) { planMove(input: $input) { verdict } }`,
      { input: { usVisaExpiry: '04/01/2027', permitFilingOn: '2027-02-20', office: 'TORONTO' } },
    );
    expect(errors?.[0]?.message).toContain('Dates are written YYYY-MM-DD.');
  });
});

describe('Mutation', () => {
  it('marks the current step done and recomputes coverage', async () => {
    const { data, errors } = await run<{
      markStepDone: { id: string; currentStep: { key: string }; coverage: { verdict: string } };
    }>(
      `mutation ($id: ID!) { markStepDone(moveId: $id, step: PERMIT_FILED) {
        id currentStep { key } coverage { verdict marginDays } permitFilingOn
      } }`,
      { id: ENGINEER_MOVE_ID },
    );
    expect(errors).toBeUndefined();
    expect(data!.markStepDone.currentStep.key).toBe('PERMIT_APPROVED');
    expect(data!.markStepDone.coverage.verdict).toBe('COVERED');
  });

  it('refuses to skip ahead', async () => {
    const { errors } = await run(
      `mutation { markStepDone(moveId: "${ENGINEER_MOVE_ID}", step: FIRST_DAY) { id } }`,
    );
    expect(errors?.[0]?.extensions?.code).toBe('BAD_USER_INPUT');
  });

  it('adds a dated note signed by the client', async () => {
    const { data } = await run<{
      addNote: { notes: { on: string; author: string; text: string }[] };
    }>(
      `mutation { addNote(moveId: "mv-mateo-alvarez", text: "Handover doc shared.", on: "2026-12-13") {
        notes { on author text }
      } }`,
    );
    expect(data!.addNote.notes[0]).toEqual({
      on: '2026-12-13',
      author: 'Harbourline Payments',
      text: 'Handover doc shared.',
    });
  });

  it('returns NOT_FOUND for a move that does not exist', async () => {
    const { errors } = await run(`mutation { addNote(moveId: "mv-nobody", text: "Hi") { id } }`);
    expect(errors?.[0]?.extensions?.code).toBe('NOT_FOUND');
  });

  it('adds a move from a plan and it shows on the board', async () => {
    const { data, errors } = await run<{ addMove: { id: string; coverage: { verdict: string } } }>(
      `mutation ($input: AddMoveInput!) { addMove(input: $input) {
        id engineer { name } currentStep { key } coverage { verdict daysAtRisk }
      } }`,
      {
        input: {
          engineerName: 'Ines Carvalho',
          role: 'iOS Engineer',
          visaType: 'H-1B',
          usVisaExpiry: '2027-04-01',
          permitFilingOn: '2027-02-20',
          office: 'VANCOUVER',
        },
      },
    );
    expect(errors).toBeUndefined();
    expect(data!.addMove.coverage.verdict).toBe('GAP');
    const board = await run<Board>(BOARD);
    expect(board.data!.moves.map((m) => m.id)).toContain(data!.addMove.id);
  });

  it('refuses to add a move the planner would refuse', async () => {
    const { errors } = await run(
      `mutation { addMove(input: { engineerName: "A", role: "B", visaType: "H-1B",
        usVisaExpiry: "2027-04-01", permitFilingOn: "2026-01-01", office: CALGARY }) { id } }`,
    );
    expect(errors?.[0]?.message).toBe('The filing date cannot be in the past.');
  });

  it('lets the engineer send a document for their own move only', async () => {
    const ok = await run<{
      submitDocument: { documents: { id: string; status: string; fileName: string | null }[] };
    }>(
      `mutation { submitDocument(documentId: "mv-priya-raman-doc-5", fileName: "police.pdf") {
        documents { id status fileName }
      } }`,
    );
    expect(ok.data!.submitDocument.documents[4]).toEqual({
      id: 'mv-priya-raman-doc-5',
      status: 'IN_REVIEW',
      fileName: 'police.pdf',
    });
    const other = await run(
      `mutation { submitDocument(documentId: "mv-tomasz-wrobel-doc-5", fileName: "x.pdf") { id } }`,
    );
    expect(other.errors?.[0]?.message).toBe('That document is not part of this move.');
  });
});
