import assert from 'node:assert';
import { ApolloLink, type OperationVariables, type TypedDocumentNode } from '@apollo/client';
import { ApolloProvider } from '@apollo/client/react';
import { addTypenameToDocument } from '@apollo/client/utilities';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { from } from 'rxjs';
import { seedMoves } from '@/domain/seed';
import { createApolloServer, createContext } from '@/graphql/server';
import { createApolloClient } from '@/lib/apollo';
import { MemoryMoveRepository } from '@/server/memory-repository';

export const TEST_TODAY = '2026-12-14';

/**
 * The app's real Apollo Client and cache, wired straight to the real Apollo Server and an
 * in-memory store, with a log of every request the client sends.
 */
export function createTestApi(today = TEST_TODAY) {
  const repo = MemoryMoveRepository.seeded(seedMoves, today);
  const server = createApolloServer();
  const requests: string[] = [];

  const execute = async <TData, TVars extends OperationVariables>(
    query: TypedDocumentNode<TData, TVars>,
    variables?: TVars,
  ) => {
    const response = await server.executeOperation(
      { query, variables },
      { contextValue: createContext(repo, today) },
    );
    assert(response.body.kind === 'single');
    return JSON.parse(JSON.stringify(response.body.singleResult)) as {
      data?: TData;
      errors?: unknown[];
    };
  };

  const link = new ApolloLink((operation) => {
    requests.push(operation.operationName ?? 'anonymous');
    return from(execute(operation.query, operation.variables) as Promise<ApolloLink.Result>);
  });
  const client = createApolloClient(link);

  /** What the server component would preload for a page. */
  const preload = async <TData, TVars extends OperationVariables>(
    query: TypedDocumentNode<TData, TVars>,
    variables?: TVars,
  ) => (await execute(addTypenameToDocument(query), variables)).data ?? null;

  const renderWithApi = (ui: ReactElement) =>
    render(<ApolloProvider client={client}>{ui}</ApolloProvider>);

  return { repo, client, requests, preload, renderWithApi };
}

/** jsdom has no matchMedia; the board asks it whether to open a drawer or a page. */
export function setWideScreen(wide: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: wide,
    media: query,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
}
