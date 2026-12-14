'use client';

import type { OperationVariables, TypedDocumentNode } from '@apollo/client';
import { useApolloClient, useQuery } from '@apollo/client/react';
import { useState } from 'react';

/**
 * Seeds the Apollo cache with data the server rendered, then reads the query from the cache.
 * If the cache already answers the query (the visitor changed something earlier in this
 * session), the cache wins, so a fresh server instance can't undo what they did.
 */
export function usePreloadedQuery<TData, TVariables extends OperationVariables>(
  query: TypedDocumentNode<TData, TVariables>,
  variables: TVariables,
  preloaded: TData | null,
  options: { returnPartialData?: boolean } = {},
) {
  const client = useApolloClient();
  useState(() => {
    if (!preloaded) return;
    const cached = client.readQuery<TData, TVariables>({ query, variables });
    if (!cached) client.writeQuery<TData, TVariables>({ query, variables, data: preloaded });
  });
  const result = useQuery(query, {
    variables,
    fetchPolicy: 'cache-first',
    returnPartialData: options.returnPartialData,
  } as useQuery.Options<TData, TVariables>);
  return { ...result, data: (result.data as TData | undefined) ?? preloaded ?? undefined };
}
