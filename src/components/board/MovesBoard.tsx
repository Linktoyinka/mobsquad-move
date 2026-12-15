'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react';
import { addDays, formatDate, plural } from '@/domain/dates';
import { OFFICE_NAMES, OFFICES, STEP_KEYS, type Office, type Verdict } from '@/domain/types';
import { MOVES_BOARD, type MoveSummary } from '@/graphql/operations';
import { coverageDetail, relativeDays, shortDate, stepDueShort, VERDICT_LABEL } from '@/lib/format';
import { MoveDrawer } from '../move/MoveDrawer';
import { usePreloadedQuery } from '../usePreloadedQuery';
import { CoverageStrip, StripLegend, type StripScale } from './CoverageStrip';
import styles from './MovesBoard.module.css';

type BoardData = { today: string; moves: MoveSummary[] };
type VerdictFilter = 'ALL' | Verdict;
type Sort = 'SOONEST' | 'LATEST';

const VERDICT_ORDER: Verdict[] = ['GAP', 'TIGHT', 'COVERED'];
const STEP_COUNT = STEP_KEYS.length;
const LANDED_STEP = STEP_KEYS.indexOf('LANDED') + 1;
/** The drawer is for wide screens; on a phone the move opens as its own page. */
const DRAWER_QUERY = '(min-width: 900px)';

export function filterMoves(
  moves: MoveSummary[],
  { verdict, office, sort }: { verdict: VerdictFilter; office: 'ALL' | Office; sort: Sort },
): MoveSummary[] {
  const direction = sort === 'LATEST' ? -1 : 1;
  return moves
    .filter(
      (m) =>
        (verdict === 'ALL' || m.coverage.verdict === verdict) &&
        (office === 'ALL' || m.office === office),
    )
    .sort(
      (a, b) =>
        direction * a.usStatus.expiresOn.localeCompare(b.usStatus.expiresOn) ||
        a.engineer.name.localeCompare(b.engineer.name),
    );
}

function stripScale(moves: MoveSummary[], today: string): StripScale {
  let end = addDays(today, 60);
  for (const m of moves) {
    if (m.coverage.confirmed) continue;
    if (m.permitWindow.latest > end) end = m.permitWindow.latest;
    if (m.usStatus.expiresOn > end) end = m.usStatus.expiresOn;
  }
  return { start: today, end: addDays(end, 7) };
}

function stepNumber(m: MoveSummary): number {
  return m.currentStep ? STEP_KEYS.indexOf(m.currentStep.key) + 1 : STEP_COUNT + 1;
}

function summary(moves: MoveSummary[]): string {
  const gaps = moves.filter((m) => m.coverage.verdict === 'GAP').length;
  const tight = moves.filter((m) => m.coverage.verdict === 'TIGHT').length;
  if (!gaps && !tight)
    return 'Every permit is on track to arrive at least two weeks before the US visa ends.';
  const parts = [];
  if (gaps)
    parts.push(`${plural(gaps, 'engineer')} could run out of US visa before the permit arrives`);
  if (tight) parts.push(`${tight} ${tight === 1 ? 'has' : 'have'} under two weeks to spare`);
  return `${parts.join('; ')}.`;
}

export function MovesBoard({ preloaded }: { preloaded: BoardData | null }) {
  const { data, error } = usePreloadedQuery(MOVES_BOARD, {}, preloaded);
  const [verdict, setVerdict] = useState<VerdictFilter>('ALL');
  const [office, setOffice] = useState<'ALL' | Office>('ALL');
  const [sort, setSort] = useState<Sort>('SOONEST');
  const [openId, setOpenId] = useState<string | null>(null);
  const router = useRouter();

  // Opening a move on a wide screen keeps the board and adds ?move=<id> to the address.
  useEffect(() => {
    const sync = () => {
      const id = new URLSearchParams(window.location.search).get('move');
      // A shared ?move= link on a phone opens the move's own page instead of a drawer.
      if (id && !window.matchMedia?.(DRAWER_QUERY).matches) {
        router.replace(`/moves/${encodeURIComponent(id)}`);
        return;
      }
      setOpenId(id);
    };
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, [router]);

  const open = useCallback((event: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    if (!window.matchMedia?.(DRAWER_QUERY).matches) return;
    event.preventDefault();
    window.history.pushState(null, '', `/moves?move=${encodeURIComponent(id)}`);
    setOpenId(id);
  }, []);

  const close = useCallback(() => {
    window.history.pushState(null, '', '/moves');
    setOpenId(null);
  }, []);

  const moves = useMemo(() => data?.moves ?? [], [data]);
  const visible = useMemo(
    () => filterMoves(moves, { verdict, office, sort }),
    [moves, verdict, office, sort],
  );

  if (!data) {
    return (
      <section className={`frame ${styles.page}`} aria-busy={!error}>
        <h1 className={styles.title}>Moves</h1>
        <p className={styles.lede} role={error ? 'alert' : undefined}>
          {error
            ? 'The moves could not be loaded. Refresh the page to try again.'
            : 'Loading moves…'}
        </p>
      </section>
    );
  }

  const today = data.today;
  const scale = stripScale(moves, today);
  const counts = Object.fromEntries(
    VERDICT_ORDER.map((v) => [v, moves.filter((m) => m.coverage.verdict === v).length]),
  ) as Record<Verdict, number>;

  return (
    <section className={`frame ${styles.page}`} aria-labelledby="moves-title">
      <div className={styles.head}>
        <div>
          <h1 id="moves-title" className={styles.title}>
            Moves
          </h1>
          <p className={styles.lede}>
            Harbourline Payments has {plural(moves.length, 'engineer')} moving to Canada.{' '}
            {summary(moves)}
          </p>
        </div>
        <a className="button button--outline" href="/api/moves.csv" download>
          Export CSV
        </a>
      </div>

      <div className={styles.controls}>
        <fieldset className={styles.verdicts}>
          <legend className="sr-only">Show coverage</legend>
          {(['ALL', ...VERDICT_ORDER] as VerdictFilter[]).map((v) => (
            <label key={v} className={styles.verdictOption} data-verdict={v}>
              <input
                type="radio"
                name="verdict"
                value={v}
                checked={verdict === v}
                onChange={() => setVerdict(v)}
              />
              <span>
                {v === 'ALL' ? 'All' : VERDICT_LABEL[v]}{' '}
                <span className={styles.count}>{v === 'ALL' ? moves.length : counts[v]}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <div className={styles.selects}>
          <label className={styles.select}>
            <span>Office</span>
            <select value={office} onChange={(e) => setOffice(e.target.value as 'ALL' | Office)}>
              <option value="ALL">All offices</option>
              {OFFICES.map((o) => (
                <option key={o} value={o}>
                  {OFFICE_NAMES[o]}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.select}>
            <span>Sort</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="SOONEST">US visa ends soonest</option>
              <option value="LATEST">US visa ends latest</option>
            </select>
          </label>
        </div>
      </div>

      <div className={styles.columns} aria-hidden="true">
        <span>Engineer</span>
        <span>US visa</span>
        <span>Now</span>
        <span className={styles.scaleHead}>
          <span>Today</span>
          <span>{shortDate(scale.end, today)}</span>
        </span>
        <span>Coverage</span>
      </div>

      <p className={styles.resultCount} role="status">
        {visible.length === moves.length
          ? `Showing all ${plural(moves.length, 'move')}`
          : `Showing ${visible.length} of ${plural(moves.length, 'move')}`}
      </p>

      {visible.length === 0 ? (
        <p className={styles.empty}>
          No moves match these filters.{' '}
          <button
            type="button"
            className={styles.reset}
            onClick={() => {
              setVerdict('ALL');
              setOffice('ALL');
            }}
          >
            Show all moves
          </button>
        </p>
      ) : (
        <ol className={styles.list}>
          {visible.map((m) => (
            <li key={m.id} className={styles.row} data-verdict={m.coverage.verdict}>
              <div className={styles.engineer}>
                <a
                  href={`/moves/${m.id}`}
                  className={styles.rowLink}
                  data-stretched
                  onClick={(e) => open(e, m.id)}
                  aria-haspopup="dialog"
                >
                  {m.engineer.name}
                </a>
                <span className={styles.meta}>
                  {m.engineer.role}, {OFFICE_NAMES[m.office]}
                </span>
              </div>
              <div className={styles.visa}>
                <span>{m.usStatus.visaType}</span>
                <span className={styles.meta}>
                  {m.usStatus.expired
                    ? `Ended ${formatDate(m.usStatus.expiresOn)}`
                    : `Ends ${shortDate(m.usStatus.expiresOn, today)}, ${relativeDays(m.usStatus.expiresOn, today)}`}
                </span>
              </div>
              <div className={styles.step}>
                <span>{m.currentStep?.label ?? 'Move complete'}</span>
                <span className={styles.meta}>
                  Step {Math.min(stepNumber(m), STEP_COUNT)} of {STEP_COUNT}
                  {m.currentStep ? `, ${stepDueShort(m.currentStep, today, m.permitWindow)}` : ''}
                </span>
              </div>
              <div className={styles.strip}>
                {m.coverage.confirmed ? (
                  <span className={styles.meta}>
                    {stepNumber(m) > LANDED_STEP ? 'Working from Canada' : 'Permit approved'}
                  </span>
                ) : (
                  <CoverageStrip move={m} scale={scale} />
                )}
              </div>
              <div className={styles.coverage}>
                <span className={styles.verdict} data-verdict={m.coverage.verdict}>
                  {VERDICT_LABEL[m.coverage.verdict]}
                </span>
                <span className={styles.meta}>{coverageDetail(m.coverage, today)}</span>
              </div>
            </li>
          ))}
        </ol>
      )}

      <div className={styles.foot}>
        <StripLegend />
        <p className={styles.note}>
          Permit window: six to eight weeks from filing. Tight means under two weeks to spare.
        </p>
      </div>

      {openId && <MoveDrawer id={openId} today={today} onClose={close} />}
    </section>
  );
}
