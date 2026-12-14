import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client';

/**
 * One cache for the whole app. Mutations write their results into it (no refetching), so
 * what the visitor just did stays on screen even if the next request hits a fresh server.
 */
export function createApolloClient(uri = '/api/graphql') {
  return new ApolloClient({
    link: new HttpLink({ uri }),
    cache: new InMemoryCache({
      typePolicies: {
        Query: {
          fields: {
            moves: { keyArgs: ['filter', 'sort'], merge: false },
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
