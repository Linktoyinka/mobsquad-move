import { MOBSQUAD_URL } from '@/lib/links';
import styles from './Footer.module.css';

export function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={`frame ${styles.inner}`}>
        <p>Concept by Abdullahi Afolabi. Sample data. Not affiliated with MobSquad.</p>
        <a href={MOBSQUAD_URL} className={styles.link}>
          mobsquad.io
        </a>
      </div>
    </footer>
  );
}
