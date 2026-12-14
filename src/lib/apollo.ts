import { ApolloClient, HttpLink, InMemoryCache, type ApolloLink } from '@apollo/client';

/**
 * One cache for the whole app. Mutations write their results into it (no refetching), so
 * what the visitor just did stays on screen even if the next request hits a fresh server.
 */
export function createApolloClient(link: ApolloLink = new HttpLink({ uri: '/api/graphql' })) {
  return new ApolloClient({
    link,
    cache: new InMemoryCache({
      typePolicies: {
        Query: {
          fields: {
            moves: { keyArgs: ['filter', 'sort'], merge: false },
            // A move already in the cache (from the board or a mutation) answers move(id)
            // without a request, which also covers moves this server instance never saw.
            move: {
              read(existing, { args, toReference }) {
                return existing ?? toReference({ __typename: 'Move', id: args?.id as string });
              },
            },
          },
        },
        Move: {
          fields: {
            steps: { merge: false },
            notes: { merge: false },
            documents: { merge: false },
          },
        },
        // Value objects with no id of their own belong to their move.
        Engineer: { merge: true },
        UsStatus: { merge: true },
        PermitWindow: { merge: true },
        Coverage: { merge: true },
        Step: { keyFields: false },
      },
    }),
  });
}
