import type { IsoDate } from '@/domain/dates';
import type { MoveRecord } from '@/domain/types';
import { MoveNotFoundError, type MoveRepository, type Seeder } from './repository';

/** Keeps moves in a Map. Copies go in and out so callers can never mutate the store. */
export class MemoryMoveRepository implements MoveRepository {
  readonly kind = 'memory';
  private readonly moves = new Map<string, MoveRecord>();

  constructor(seed: MoveRecord[] = []) {
    for (const move of seed) this.moves.set(move.id, structuredClone(move));
  }

  static seeded(seeder: Seeder, today: IsoDate): MemoryMoveRepository {
    return new MemoryMoveRepository(seeder(today));
  }

  async list(client: string): Promise<MoveRecord[]> {
    return [...this.moves.values()]
      .filter((m) => m.client === client)
      .map((m) => structuredClone(m));
  }

  async get(id: string): Promise<MoveRecord | null> {
    const move = this.moves.get(id);
    return move ? structuredClone(move) : null;
  }

  async insert(move: MoveRecord): Promise<MoveRecord> {
    if (this.moves.has(move.id)) throw new Error(`Move ${move.id} already exists.`);
    this.moves.set(move.id, structuredClone(move));
    return structuredClone(move);
  }

  async update(id: string, change: (move: MoveRecord) => MoveRecord): Promise<MoveRecord> {
    const existing = this.moves.get(id);
    if (!existing) throw new MoveNotFoundError(id);
    const next = change(structuredClone(existing));
    this.moves.set(id, structuredClone(next));
    return structuredClone(next);
  }
}
