import 'server-only';
import { todayIso } from '@/domain/dates';
import { seedMoves } from '@/domain/seed';
import { MemoryMoveRepository } from './memory-repository';
import type { MoveRepository } from './repository';

const globalStore = globalThis as typeof globalThis & {
  __mobsquadMoveRepo?: Promise<MoveRepository>;
};

async function create(): Promise<MoveRepository> {
  const uri = process.env.MONGODB_URI;
  if (!uri) return MemoryMoveRepository.seeded(seedMoves, todayIso());
  const [{ MongoClient }, { MongoMoveRepository }] = await Promise.all([
    import('mongodb'),
    import('./mongo-repository'),
  ]);
  const client = new MongoClient(uri);
  await client.connect();
  return new MongoMoveRepository(client.db(process.env.MONGODB_DB || 'mobsquad_move'), {
    seeder: seedMoves,
    today: () => todayIso(),
  });
}

/** One store per server process (kept across hot reloads in development). */
export function getRepository(): Promise<MoveRepository> {
  globalStore.__mobsquadMoveRepo ??= create().catch((error: unknown) => {
    globalStore.__mobsquadMoveRepo = undefined;
    throw error;
  });
  return globalStore.__mobsquadMoveRepo;
}
