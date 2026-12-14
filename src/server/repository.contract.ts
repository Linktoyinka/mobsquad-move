import { beforeEach, describe, expect, it } from 'vitest';
import { markStepDone } from '@/domain/moves';
import { ENGINEER_MOVE_ID, SAMPLE_CLIENT } from '@/domain/seed';
import type { MoveRecord } from '@/domain/types';
import { MoveNotFoundError, type MoveRepository } from './repository';

export const CONTRACT_TODAY = '2026-12-14';

/** The behaviour every MoveRepository must share, run against each implementation. */
export function repositoryContract(name: string, make: () => Promise<MoveRepository>) {
  describe(`${name} repository`, () => {
    let repo: MoveRepository;

    beforeEach(async () => {
      repo = await make();
    });

    it('lists the seeded moves for a client', async () => {
      const moves = await repo.list(SAMPLE_CLIENT);
      expect(moves).toHaveLength(6);
      expect(await repo.list('Someone Else')).toEqual([]);
    });

    it('gets one move by id', async () => {
      expect((await repo.get(ENGINEER_MOVE_ID))?.engineerName).toBe('Priya Raman');
      expect(await repo.get('mv-nobody')).toBeNull();
    });

    it('inserts a move', async () => {
      const base = (await repo.get(ENGINEER_MOVE_ID))!;
      const copy: MoveRecord = { ...base, id: 'mv-copy', engineerName: 'Copy' };
      await repo.insert(copy);
      expect((await repo.get('mv-copy'))?.engineerName).toBe('Copy');
      expect(await repo.list(SAMPLE_CLIENT)).toHaveLength(7);
    });

    it('updates through a pure change and returns the result', async () => {
      const updated = await repo.update(ENGINEER_MOVE_ID, (m) =>
        markStepDone(m, 'PERMIT_FILED', CONTRACT_TODAY),
      );
      expect(updated.completed).toHaveLength(5);
      expect((await repo.get(ENGINEER_MOVE_ID))!.completed).toHaveLength(5);
    });

    it('leaves the move alone when the change refuses', async () => {
      await expect(
        repo.update(ENGINEER_MOVE_ID, (m) => markStepDone(m, 'LANDED', CONTRACT_TODAY)),
      ).rejects.toThrow("can't be marked done yet");
      expect((await repo.get(ENGINEER_MOVE_ID))!.completed).toHaveLength(4);
    });

    it('reports a missing move', async () => {
      await expect(repo.update('mv-nobody', (m) => m)).rejects.toBeInstanceOf(MoveNotFoundError);
    });

    it('never lets a caller mutate stored data by accident', async () => {
      const move = (await repo.get(ENGINEER_MOVE_ID))!;
      move.notes.push({ id: 'x', on: CONTRACT_TODAY, author: 'x', text: 'x' });
      expect((await repo.get(ENGINEER_MOVE_ID))!.notes).toHaveLength(2);
    });
  });
}
