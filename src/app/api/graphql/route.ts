import { startServerAndCreateNextHandler } from '@as-integrations/next';
import type { NextRequest } from 'next/server';
import type { GraphQLContext } from '@/graphql/resolvers';
import { createApolloServer, createContext } from '@/graphql/server';
import { getRepository } from '@/server/instance';

const handler = startServerAndCreateNextHandler<NextRequest, GraphQLContext>(createApolloServer(), {
  context: async () => createContext(await getRepository()),
});

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  return handler(request);
}

export async function POST(request: NextRequest) {
  return handler(request);
}
