'use client';

import type { ApolloClient } from '@apollo/client';
import { ApolloProvider } from '@apollo/client/react';
import type { ReactNode } from 'react';
import { createApolloClient } from '@/lib/apollo';

let browserClient: ApolloClient | undefined;

/**
 * One Apollo Client for the whole visit, so the cache outlives page changes.
 * On the server every render gets its own client: no visitor sees another's data.
 */
function getClient(): ApolloClient {
  if (typeof window === 'undefined') return createApolloClient();
  browserClient ??= createApolloClient();
  return browserClient;
}

/** Wraps only the pages that read data, so the welcome page ships no Apollo code. */
export function Providers({ children }: { children: ReactNode }) {
  return <ApolloProvider client={getClient()}>{children}</ApolloProvider>;
}
