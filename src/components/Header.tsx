import Image from 'next/image';
import Link from 'next/link';
import { Nav, ViewSwitch } from './Nav';
import styles from './Header.module.css';

export function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.bar}>
        <div className={`frame ${styles.barInner}`}>
          <ViewSwitch />
        </div>
      </div>
      <div className={`frame ${styles.inner}`}>
        <Link href="/" className={styles.brand} aria-label="MobSquad Move, home">
          <Image
            src="/mobsquad.svg"
            alt="MobSquad"
            width={228}
            height={34}
            priority
            className={styles.logo}
          />
          <span className={styles.product} aria-hidden="true">
            <span className={styles.slashes}>{'//'}</span> Move
          </span>
        </Link>
        <Nav />
      </div>
    </header>
  );
}
