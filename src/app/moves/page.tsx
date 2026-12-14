import type { Metadata } from 'next';
import { MovesBoard } from '@/components/board/MovesBoard';
import { MOVES_BOARD } from '@/graphql/operations';
import { preload } from '@/server/preload';

export const metadata: Metadata = { title: 'Moves' };
export const dynamic = 'force-dynamic';

export default async function MovesPage() {
  return <MovesBoard preloaded={await preload(MOVES_BOARD, {})} />;
}
