import type { IsoDate } from '@/domain/dates';
import type { MoveRecord } from '@/domain/types';

export class MoveNotFoundError extends Error {
  constructor(readonly id: string) {
    super(`No move with id ${id}.`);
    this.name = 'MoveNotFoundError';
  }
}

/**
 * Where moves live. The demo runs on the in-memory store; setting MONGODB_URI switches the
 * same API to MongoDB without touching the resolvers.
 */
export interface MoveRepository {
  readonly kind: 'memory' | 'mongodb';
  /** Every move for one client, in no particular order. */
  list(client: string): Promise<MoveRecord[]>;
  get(id: string): Promise<MoveRecord | null>;
  insert(move: MoveRecord): Promise<MoveRecord>;
  /**
   * Read, change and write one move. `change` is pure and may throw to refuse the change;
   * implementations make sure two writers can't overwrite each other.
   */
  update(id: string, change: (move: MoveRecord) => MoveRecord): Promise<MoveRecord>;
}

export type Seeder = (today: IsoDate) => MoveRecord[];
