import { daysBetween } from '@/domain/dates';
import type { MoveSummary } from '@/graphql/operations';
import styles from './CoverageStrip.module.css';

/** Just what the strip draws, so a plan can use it as well as a move. */
export interface StripMove {
  permitWindow: MoveSummary['permitWindow'];
  usStatus: Pick<MoveSummary['usStatus'], 'expiresOn'>;
  coverage: Pick<MoveSummary['coverage'], 'confirmed' | 'workFromCanadaBy'>;
}

export interface StripScale {
  start: string;
  end: string;
}

const WIDTH = 1000;

/**
 * The permit window drawn against the US visa expiry on a shared time scale, so a column of
 * strips reads as one chart: purple is when the permit can arrive, the dark tick is when the
 * US visa ends, red is the part of the window past that tick.
 */
export function CoverageStrip({
  move,
  scale,
  large = false,
}: {
  move: StripMove;
  scale: StripScale;
  large?: boolean;
}) {
  const span = Math.max(1, daysBetween(scale.start, scale.end));
  const x = (date: string) =>
    Math.min(WIDTH, Math.max(0, (daysBetween(scale.start, date) / span) * WIDTH));
  const { earliest, latest } = move.permitWindow;
  const expiry = move.usStatus.expiresOn;
  const c = move.coverage;
  const expiryVisible = expiry >= scale.start && expiry <= scale.end;

  return (
    <svg
      className={large ? `${styles.strip} ${styles.large}` : styles.strip}
      viewBox={`0 0 ${WIDTH} 24`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <line x1="0" x2={WIDTH} y1="12" y2="12" className={styles.track} />
      {c.confirmed ? (
        <rect x={x(c.workFromCanadaBy) - 4} y="6" width="8" height="12" className={styles.window} />
      ) : (
        <>
          <rect
            x={x(earliest)}
            y="6"
            width={Math.max(4, x(latest) - x(earliest))}
            height="12"
            className={styles.window}
          />
          {latest > expiry && (
            <rect
              x={x(expiry > earliest ? expiry : earliest)}
              y="6"
              width={Math.max(3, x(latest) - x(expiry > earliest ? expiry : earliest))}
              height="12"
              className={styles.gap}
            />
          )}
        </>
      )}
      {expiryVisible && (
        <line x1={x(expiry)} x2={x(expiry)} y1="1" y2="23" className={styles.expiry} />
      )}
    </svg>
  );
}

export function StripLegend() {
  return (
    <span className={styles.legend} aria-hidden="true">
      <span className={styles.key}>
        <svg width="16" height="10" viewBox="0 0 16 10">
          <rect width="16" height="10" className={styles.window} />
        </svg>
        Permit window
      </span>
      <span className={styles.key}>
        <svg width="4" height="14" viewBox="0 0 4 14">
          <rect width="2" height="14" x="1" className={styles.expiryFill} />
        </svg>
        US visa ends
      </span>
      <span className={styles.key}>
        <svg width="16" height="10" viewBox="0 0 16 10">
          <rect width="16" height="10" className={styles.gap} />
        </svg>
        Uncovered
      </span>
    </span>
  );
}
