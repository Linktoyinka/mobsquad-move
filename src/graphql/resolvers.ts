import { GraphQLError, GraphQLScalarType, Kind } from 'graphql';
import { isIsoDate, type IsoDate } from '@/domain/dates';
import {
  addNote,
  coverageFor,
  createMove,
  currentStep,
  isFiled,
  markStepDone,
  MoveRuleError,
  projectSteps,
  submitDocument,
  windowFor,
  type NewMoveInput,
} from '@/domain/moves';
import { planMove, PlanInputError, type PlanInput } from '@/domain/planner';
import type { MoveRecord, Office, StepKey, Verdict } from '@/domain/types';
import { MoveNotFoundError, type MoveRepository } from '@/server/repository';

export interface GraphQLContext {
  repo: MoveRepository;
  today: IsoDate;
  /** The client whose moves this request may see and change. */
  client: string;
  /** The move belonging to the signed-in engineer. */
  engineerMoveId: string;
  newId: () => string;
}

function badInput(message: string, field?: string): GraphQLError {
  return new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT', field } });
}

function notFound(id: string): GraphQLError {
  return new GraphQLError(`No move with id ${id}.`, { extensions: { code: 'NOT_FOUND' } });
}

/** Turns domain errors into GraphQL errors the client can show; anything else stays internal. */
async function guard<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof MoveRuleError) throw badInput(error.message);
    if (error instanceof PlanInputError) throw badInput(error.message, error.field);
    if (error instanceof MoveNotFoundError) throw notFound(error.id);
    throw error;
  }
}

function parseDate(value: unknown): IsoDate {
  if (!isIsoDate(value)) throw new GraphQLError('Dates are written YYYY-MM-DD.');
  return value;
}

const DateScalar = new GraphQLScalarType<IsoDate, IsoDate>({
  name: 'Date',
  description: 'A calendar date, YYYY-MM-DD.',
  serialize: parseDate,
  parseValue: parseDate,
  parseLiteral(ast) {
    if (ast.kind !== Kind.STRING) throw new GraphQLError('Dates are written as strings.');
    return parseDate(ast.value);
  },
});

/** Loads a move the current client may change, then applies a domain change to it. */
async function changeMove(
  ctx: GraphQLContext,
  id: string,
  change: (move: MoveRecord) => MoveRecord,
): Promise<MoveRecord> {
  return guard(() =>
    ctx.repo.update(id, (move) => {
      if (move.client !== ctx.client) throw new MoveNotFoundError(id);
      return change(move);
    }),
  );
}

export const resolvers = {
  Date: DateScalar,

  Query: {
    today: (_: unknown, __: unknown, ctx: GraphQLContext) => ctx.today,

    async moves(
      _: unknown,
      args: { filter?: { verdict?: Verdict | null; office?: Office | null } | null; sort?: string },
      ctx: GraphQLContext,
    ) {
      const all = await ctx.repo.list(ctx.client);
      const { verdict, office } = args.filter ?? {};
      const picked = all.filter(
        (m) =>
          (!office || m.office === office) &&
          (!verdict || coverageFor(m, ctx.today).verdict === verdict),
      );
      const direction = args.sort === 'EXPIRY_DESC' ? -1 : 1;
      return picked.sort(
        (a, b) =>
          direction * a.usVisaExpiry.localeCompare(b.usVisaExpiry) ||
          a.engineerName.localeCompare(b.engineerName),
      );
    },

    async move(_: unknown, args: { id: string }, ctx: GraphQLContext) {
      const move = await ctx.repo.get(args.id);
      return move && move.client === ctx.client ? move : null;
    },

    async myMove(_: unknown, __: unknown, ctx: GraphQLContext) {
      const move = await ctx.repo.get(ctx.engineerMoveId);
      if (!move) throw notFound(ctx.engineerMoveId);
      return move;
    },

    planMove: (_: unknown, args: { input: PlanInput }, ctx: GraphQLContext) =>
      guard(async () => planMove(args.input, ctx.today)),
  },

  Mutation: {
    markStepDone: (_: unknown, args: { moveId: string; step: StepKey }, ctx: GraphQLContext) =>
      changeMove(ctx, args.moveId, (move) => markStepDone(move, args.step, ctx.today)),

    addNote: (
      _: unknown,
      args: { moveId: string; text: string; on?: IsoDate | null },
      ctx: GraphQLContext,
    ) =>
      changeMove(ctx, args.moveId, (move) =>
        addNote(move, {
          id: ctx.newId(),
          text: args.text,
          on: args.on ?? ctx.today,
          author: ctx.client,
        }),
      ),

    submitDocument: (
      _: unknown,
      args: { documentId: string; fileName: string },
      ctx: GraphQLContext,
    ) =>
      guard(() =>
        ctx.repo.update(ctx.engineerMoveId, (move) =>
          submitDocument(move, args.documentId, args.fileName, ctx.today),
        ),
      ),

    addMove: (_: unknown, args: { input: NewMoveInput }, ctx: GraphQLContext) =>
      guard(async () => {
        // The same checks as the planner, so a plan that was refused can't be saved either.
        planMove(args.input, ctx.today);
        const move = createMove(args.input, {
          id: `mv-${ctx.newId()}`,
          client: ctx.client,
          today: ctx.today,
        });
        return ctx.repo.insert(move);
      }),
  },

  Move: {
    engineer: (m: MoveRecord) => ({ name: m.engineerName, role: m.role }),
    usStatus: (m: MoveRecord, _: unknown, ctx: GraphQLContext) => ({
      visaType: m.visaType,
      expiresOn: m.usVisaExpiry,
      expired: m.usVisaExpiry < ctx.today,
    }),
    permitFiled: (m: MoveRecord) => isFiled(m),
    permitWindow: (m: MoveRecord, _: unknown, ctx: GraphQLContext) => windowFor(m, ctx.today),
    steps: (m: MoveRecord, _: unknown, ctx: GraphQLContext) => projectSteps(m, ctx.today),
    currentStep: (m: MoveRecord, _: unknown, ctx: GraphQLContext) => {
      const key = currentStep(m);
      return key ? projectSteps(m, ctx.today).find((s) => s.key === key) : null;
    },
    coverage: (m: MoveRecord, _: unknown, ctx: GraphQLContext) => coverageFor(m, ctx.today),
  },
};
