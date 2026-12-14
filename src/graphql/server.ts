import { ApolloServer } from '@apollo/server';
import { randomUUID } from 'node:crypto';
import { todayIso } from '@/domain/dates';
import { ENGINEER_MOVE_ID, SAMPLE_CLIENT } from '@/domain/seed';
import type { MoveRepository } from '@/server/repository';
import { resolvers, type GraphQLContext } from './resolvers';
import { typeDefs } from './schema';

export function createApolloServer(): ApolloServer<GraphQLContext> {
  return new ApolloServer<GraphQLContext>({
    typeDefs,
    resolvers,
    // The schema is the documentation for this demo, so it stays open to explore.
    introspection: true,
    includeStacktraceInErrorResponses: process.env.NODE_ENV !== 'production',
  });
}

/**
 * Per-request context. There is no sign-in in the demo, so every request acts as the sample
 * client (and the sample engineer for `myMove`).
 */
export function createContext(repo: MoveRepository, today: string = todayIso()): GraphQLContext {
  return {
    repo,
    today,
    client: SAMPLE_CLIENT,
    engineerMoveId: ENGINEER_MOVE_ID,
    newId: () => randomUUID().slice(0, 8),
  };
}
