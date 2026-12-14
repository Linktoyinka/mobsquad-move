'use client';

import { useEffect } from 'react';
import { formatDate } from '@/domain/dates';
import styles from './Countdown.module.css';

/**
 * React wrapper for the <ms-countdown> custom element. The server renders a plain text
 * fallback inside it; once the element is defined in the browser, its shadow DOM takes over.
 */
export function Countdown({ date, label }: { date: string; label: string }) {
  useEffect(() => {
    import('./ms-countdown').then((m) => m.defineMsCountdown());
  }, []);

  return (
    <ms-countdown date={date} label={label} className={styles.countdown}>
      <span className={styles.fallback}>
        {label}: {formatDate(date)}
      </span>
    </ms-countdown>
  );
}
