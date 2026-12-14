import type { ApolloClient, Reference } from '@apollo/client';
import { MOVES_BOARD, type MoveDetail } from '@/graphql/operations';

/**
 * Puts a newly added move on the cached board. The mutation result already holds the whole
 * move, so no request is needed when the board is cached. If the visitor has not opened the
 * board yet, it is loaded once first, then the new move is added to it, so it shows even if
 * that request reaches a server instance that never saw the move.
 */
export async function addMoveToBoard(client: ApolloClient, move: MoveDetail): Promise<void> {
  if (!client.readQuery({ query: MOVES_BOARD })) {
    try {
      await client.query({ query: MOVES_BOARD, fetchPolicy: 'network-only' });
    } catch {
      return;
    }
  }
  client.cache.modify({
    fields: {
      moves(existing: readonly Reference[] = [], { readField, toReference }) {
        if (existing.some((ref) => readField('id', ref) === move.id)) return existing;
        const ref = toReference({ __typename: 'Move', id: move.id });
        return ref ? [...existing, ref] : existing;
      },
    },
  });
}
