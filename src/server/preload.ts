import 'server-only';
import type { TypedDocumentNode } from '@apollo/client';
import { addTypenameToDocument } from '@apollo/client/utilities';
import { createApolloServer, createContext } from '@/graphql/server';
import { getRepository } from './instance';

const server = createApolloServer();

/**
 * Runs a client query on the server during rendering, so the first paint already has data.
 * The same document goes into the browser's Apollo cache, with __typename added the way the
 * client cache expects it.
 */
export async function preload<TData, TVariables extends Record<string, unknown>>(
  query: TypedDocumentNode<TData, TVariables>,
  variables?: TVariables,
): Promise<TData | null> {
  const response = await server.executeOperation<TData, TVariables>(
    { query: addTypenameToDocument(query), variables },
    { contextValue: createContext(await getRepository()) },
  );
  if (response.body.kind !== 'single' || response.body.singleResult.errors) return null;
  const data = response.body.singleResult.data;
  // graphql-js builds null-prototype objects; React can only hand plain JSON to the browser.
  return data ? (JSON.parse(JSON.stringify(data)) as TData) : null;
}
