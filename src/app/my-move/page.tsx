import type { Metadata } from 'next';
import { MyMove } from '@/components/engineer/MyMove';
import { MY_MOVE } from '@/graphql/operations';
import { preload } from '@/server/preload';

export const metadata: Metadata = { title: 'My move' };
export const dynamic = 'force-dynamic';

export default async function MyMovePage() {
  return <MyMove preloaded={await preload(MY_MOVE, {})} />;
}
