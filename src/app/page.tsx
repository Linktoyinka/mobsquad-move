import Link from 'next/link';
import { todayIso } from '@/domain/dates';
import { coverageFor } from '@/domain/moves';
import { SAMPLE_CLIENT } from '@/domain/seed';
import { getRepository } from '@/server/instance';
import styles from './page.module.css';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const today = todayIso();
  const repo = await getRepository();
  const moves = await repo.list(SAMPLE_CLIENT);
  const atRisk = moves.filter((m) => coverageFor(m, today).verdict !== 'COVERED').length;

  return (
    <section className={`frame ${styles.page}`}>
      <h1>MobSquad Move</h1>
      <p className={styles.lede}>
        {SAMPLE_CLIENT} has {moves.length} engineers moving to Canada; {atRisk} need attention
        before their US visa runs out.
      </p>
      <p className={styles.api}>
        <Link className="button" href="/moves">
          Open the Moves board
        </Link>
      </p>
    </section>
  );
}
