// @vitest-environment node
import { MongoClient } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { MoveRecord } from '@/domain/types';
import { ENGINEER_MOVE_ID, SAMPLE_CLIENT, seedMoves } from '@/domain/seed';
import { MongoMoveRepository } from './mongo-repository';
import { CONTRACT_TODAY, repositoryContract } from './repository.contract';

let mongod: MongoMemoryServer;
let client: MongoClient;
let dbCount = 0;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  client = await MongoClient.connect(mongod.getUri());
}, 120_000);

afterAll(async () => {
  await client?.close();
  await mongod?.stop();
});

/** A fresh database per test, seeded on first use like production. */
function fresh() {
  dbCount += 1;
  return new MongoMoveRepository(client.db(`move_test_${dbCount}`), {
    seeder: seedMoves,
    today: () => CONTRACT_TODAY,
  });
}

repositoryContract('MongoDB', async () => fresh());

describe('MongoDB repository specifics', () => {
  it('stores the move id as _id and does not leak the revision', async () => {
    const repo = fresh();
    const move = (await repo.get(ENGINEER_MOVE_ID))!;
    expect(move.id).toBe(ENGINEER_MOVE_ID);
    expect(move).not.toHaveProperty('_id');
    expect(move).not.toHaveProperty('rev');
  });

  it('does not seed a database that already has moves', async () => {
    const repo = fresh();
    await repo.list(SAMPLE_CLIENT);
    const again = new MongoMoveRepository(client.db(`move_test_${dbCount}`), {
      seeder: seedMoves,
      today: () => CONTRACT_TODAY,
    });
    expect(await again.list(SAMPLE_CLIENT)).toHaveLength(6);
  });

  it('does not lose a concurrent change', async () => {
    const repo = fresh();
    await repo.list(SAMPLE_CLIENT);
    const note = (id: string) => (m: MoveRecord) => ({
      ...m,
      notes: [...m.notes, { id, on: CONTRACT_TODAY, author: 'test', text: id }],
    });
    await Promise.all([
      repo.update(ENGINEER_MOVE_ID, note('a')),
      repo.update(ENGINEER_MOVE_ID, note('b')),
    ]);
    const ids = (await repo.get(ENGINEER_MOVE_ID))!.notes.map((n) => n.id);
    expect(ids).toEqual(expect.arrayContaining(['a', 'b']));
  });
});
