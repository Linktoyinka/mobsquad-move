// @vitest-environment node
import { seedMoves } from '@/domain/seed';
import { MemoryMoveRepository } from './memory-repository';
import { CONTRACT_TODAY, repositoryContract } from './repository.contract';

repositoryContract('in-memory', async () => MemoryMoveRepository.seeded(seedMoves, CONTRACT_TODAY));
