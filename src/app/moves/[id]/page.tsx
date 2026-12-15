import type { Metadata } from 'next';
import Link from 'next/link';
import { Providers } from '@/components/Providers';
import { MoveDetail } from '@/components/move/MoveDetail';
import { MOVE_BY_ID } from '@/graphql/operations';
import { preload } from '@/server/preload';
import styles from './page.module.css';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await preload(MOVE_BY_ID, { id: (await params).id });
  return { title: data?.move?.engineer.name ?? 'Move' };
}

/** A move as its own page: phones, shared links and new tabs. Wide screens use the drawer. */
export default async function MovePage({ params }: Props) {
  const { id } = await params;
  const data = await preload(MOVE_BY_ID, { id });
  return (
    <div className={`frame ${styles.page}`}>
      <Link href="/moves" className={styles.back}>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          <path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
        All moves
      </Link>
      {/* Not-found is decided in the browser too: the cache may hold a move this server lacks. */}
      <Providers>
        <MoveDetail id={id} variant="page" preloaded={data?.move ? data : null} />
      </Providers>
    </div>
  );
}
