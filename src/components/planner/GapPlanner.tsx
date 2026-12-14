'use client';

import { CombinedGraphQLErrors } from '@apollo/client';
import { useApolloClient, useMutation, useQuery } from '@apollo/client/react';
import Link from 'next/link';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { addDays, formatDate, isIsoDate, laterOf, plural } from '@/domain/dates';
import { OFFICE_NAMES, OFFICES, type Office } from '@/domain/types';
import {
  ADD_MOVE,
  PLAN_MOVE,
  type MoveDetail,
  type PlanInputVars,
  type PlanView,
} from '@/graphql/operations';
import { addMoveToBoard } from '@/lib/board-cache';
import { dateRange, shortDate, VERDICT_LABEL } from '@/lib/format';
import { CoverageStrip } from '../board/CoverageStrip';
import styles from './GapPlanner.module.css';

export const VISA_TYPES = ['H-1B', 'L-1A', 'L-1B', 'O-1', 'TN', 'E-3', 'F-1 OPT (STEM)'];
const TWO_WEEKS = 14;

type PlanData = { today: string; planMove: PlanView };
type Field = 'usVisaExpiry' | 'permitFilingOn';

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

/** The field a server-side refusal belongs to, so the message can sit under that input. */
function fieldError(error: unknown): { field?: Field; message: string } | null {
  if (!error) return null;
  if (CombinedGraphQLErrors.is(error)) {
    const first = error.errors[0];
    return {
      field: first?.extensions?.field as Field | undefined,
      message: first?.message ?? 'The plan could not be worked out.',
    };
  }
  return { message: 'The plan could not be worked out. Check your connection and try again.' };
}

function errorText(error: unknown): string {
  if (CombinedGraphQLErrors.is(error)) return error.errors[0]?.message ?? 'Something went wrong.';
  return 'Something went wrong. Try again.';
}

export function GapPlanner({
  today,
  defaults,
  preloaded,
}: {
  today: string;
  defaults: PlanInputVars;
  preloaded: PlanData | null;
}) {
  const client = useApolloClient();
  // Seed the cache with the server-rendered plan for the starting inputs.
  useState(() => {
    if (!preloaded) return;
    const variables = { input: defaults };
    if (!client.readQuery({ query: PLAN_MOVE, variables })) {
      client.writeQuery({ query: PLAN_MOVE, variables, data: preloaded });
    }
  });

  const [usVisaExpiry, setExpiry] = useState(defaults.usVisaExpiry);
  const [permitFilingOn, setFiling] = useState(defaults.permitFilingOn);
  const [office, setOffice] = useState<Office>(defaults.office);

  const input = useDebounced<PlanInputVars>({ usVisaExpiry, permitFilingOn, office }, 250);
  const localError: { field: Field; message: string } | null = !isIsoDate(usVisaExpiry)
    ? { field: 'usVisaExpiry', message: 'Enter the date the US visa ends.' }
    : !isIsoDate(permitFilingOn)
      ? { field: 'permitFilingOn', message: 'Enter the date the permit can be filed.' }
      : null;
  const ready = isIsoDate(input.usVisaExpiry) && isIsoDate(input.permitFilingOn);

  const { data, previousData, error, loading } = useQuery(PLAN_MOVE, {
    variables: { input },
    skip: !ready,
    fetchPolicy: 'cache-first',
  });
  const serverError = fieldError(error);
  const problem = localError ?? serverError;
  const plan = problem ? null : (data ?? previousData)?.planMove;
  const ids = { expiry: useId(), filing: useId(), office: useId(), result: useId() };

  // A filing date that leaves two weeks of margin, or today if none can.
  const suggestion =
    plan && plan.verdict !== 'COVERED'
      ? laterOf(addDays(plan.latestSafeFilingOn, -TWO_WEEKS), today)
      : null;

  return (
    <div className={`frame ${styles.page}`}>
      <h1 className={styles.title}>Gap planner</h1>
      <p className={styles.lede}>
        Check whether a Canadian work permit lands before an engineer&apos;s US visa runs out, and
        when to file so that it does.
      </p>

      <div className={styles.layout}>
        <form className={styles.inputs} onSubmit={(e) => e.preventDefault()} noValidate>
          <div className={styles.field}>
            <label htmlFor={ids.expiry}>US visa ends</label>
            <input
              id={ids.expiry}
              type="date"
              value={usVisaExpiry}
              min={addDays(today, 1)}
              onChange={(e) => setExpiry(e.target.value)}
              aria-invalid={problem?.field === 'usVisaExpiry' || undefined}
              aria-describedby={`${ids.expiry}-hint`}
            />
            <span id={`${ids.expiry}-hint`} className={styles.hint}>
              {problem?.field === 'usVisaExpiry' ? (
                <span className={styles.error}>{problem.message}</span>
              ) : (
                'The expiry date on the current US visa or status.'
              )}
            </span>
          </div>

          <div className={styles.field}>
            <label htmlFor={ids.filing}>Work permit can be filed</label>
            <input
              id={ids.filing}
              type="date"
              value={permitFilingOn}
              min={today}
              onChange={(e) => setFiling(e.target.value)}
              aria-invalid={problem?.field === 'permitFilingOn' || undefined}
              aria-describedby={`${ids.filing}-hint`}
            />
            <span id={`${ids.filing}-hint`} className={styles.hint}>
              {problem?.field === 'permitFilingOn' ? (
                <span className={styles.error}>{problem.message}</span>
              ) : (
                'Once the code test is passed and the engineer has joined the roster.'
              )}
            </span>
          </div>

          <fieldset className={styles.offices}>
            <legend>Office</legend>
            <div className={styles.officeOptions}>
              {OFFICES.map((o) => (
                <label key={o} className={styles.officeOption}>
                  <input
                    type="radio"
                    name={ids.office}
                    value={o}
                    checked={office === o}
                    onChange={() => setOffice(o)}
                  />
                  <span>{OFFICE_NAMES[o]}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </form>

        <section
          className={styles.result}
          aria-labelledby={ids.result}
          aria-busy={loading || undefined}
        >
          <h2 id={ids.result} className="sr-only">
            Result
          </h2>
          {plan ? (
            <PlanResult
              plan={plan}
              today={today}
              suggestion={suggestion}
              onUseSuggestion={(date) => setFiling(date)}
            />
          ) : (
            <p className={styles.waiting} role={problem ? 'alert' : undefined}>
              {problem && !problem.field ? problem.message : 'Enter both dates to see the plan.'}
            </p>
          )}
        </section>
      </div>

      {plan && <AddToMoves plan={plan} />}
    </div>
  );
}

function PlanResult({
  plan,
  today,
  suggestion,
  onUseSuggestion,
}: {
  plan: PlanView;
  today: string;
  suggestion: string | null;
  onUseSuggestion: (date: string) => void;
}) {
  const scaleStart = today;
  const lastDate = plan.window.latest > plan.usVisaExpiry ? plan.window.latest : plan.usVisaExpiry;
  const scaleEnd = addDays(lastDate, 10);
  const detail =
    plan.verdict === 'GAP'
      ? `Up to ${plural(plan.daysAtRisk, 'day')} without cover`
      : `${plural(plan.marginDays, 'day')} to spare`;

  return (
    <>
      <p className={styles.verdict} data-verdict={plan.verdict} aria-live="polite">
        {VERDICT_LABEL[plan.verdict]}
        <span className={styles.verdictDetail}>{detail}</span>
      </p>
      <p className={styles.recommendation}>{plan.recommendation}</p>

      <figure className={styles.chart}>
        <CoverageStrip
          move={{
            permitWindow: plan.window,
            usStatus: { expiresOn: plan.usVisaExpiry },
            coverage: { confirmed: false, workFromCanadaBy: plan.window.latest },
          }}
          scale={{ start: scaleStart, end: scaleEnd }}
          large
        />
        <figcaption className={styles.axis}>
          <span>Today</span>
          <span>US visa ends {shortDate(plan.usVisaExpiry, today)}</span>
          <span>{shortDate(scaleEnd, today)}</span>
        </figcaption>
      </figure>

      <dl className={styles.facts}>
        <div>
          <dt>Permit window</dt>
          <dd>{dateRange(plan.window.earliest, plan.window.latest, today)}</dd>
        </div>
        <div>
          <dt>Latest safe filing date</dt>
          <dd>
            {plan.latestSafeFilingOn < today
              ? `Passed (${shortDate(plan.latestSafeFilingOn, today)})`
              : formatDate(plan.latestSafeFilingOn)}
          </dd>
        </div>
        <div>
          <dt>Margin</dt>
          <dd>
            {plan.marginDays < 0
              ? `${plural(-plan.marginDays, 'day')} short`
              : plural(plan.marginDays, 'day')}
          </dd>
        </div>
      </dl>

      {suggestion && suggestion !== plan.permitFilingOn && (
        <button
          type="button"
          className={`button button--outline ${styles.suggest}`}
          onClick={() => onUseSuggestion(suggestion)}
        >
          {suggestion === today
            ? 'Try filing today'
            : `Try filing on ${shortDate(suggestion, today)}`}
        </button>
      )}
    </>
  );
}

function AddToMoves({ plan }: { plan: PlanView }) {
  const client = useApolloClient();
  const [addMove, { loading }] = useMutation(ADD_MOVE);
  const [engineerName, setName] = useState('');
  const [role, setRole] = useState('');
  const [visaType, setVisaType] = useState(VISA_TYPES[0]!);
  const [missing, setMissing] = useState<'name' | 'role' | null>(null);
  const [failure, setFailure] = useState('');
  const [added, setAdded] = useState<MoveDetail | null>(null);
  const ids = { name: useId(), role: useId(), visa: useId(), heading: useId() };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFailure('');
    if (!engineerName.trim()) return setMissing('name');
    if (!role.trim()) return setMissing('role');
    setMissing(null);
    try {
      const { data } = await addMove({
        variables: {
          input: {
            engineerName,
            role,
            visaType,
            usVisaExpiry: plan.usVisaExpiry,
            permitFilingOn: plan.permitFilingOn,
            office: plan.office,
          },
        },
      });
      if (!data) return;
      await addMoveToBoard(client, data.addMove);
      setAdded(data.addMove);
      setName('');
      setRole('');
    } catch (error) {
      setFailure(errorText(error));
    }
  };

  return (
    <section className={styles.add} aria-labelledby={ids.heading}>
      <h2 id={ids.heading} className={styles.addTitle}>
        Add to moves
      </h2>
      <p className={styles.addLede}>
        Start tracking this engineer with the dates above. The move begins at Application received.
      </p>

      <form className={styles.addForm} onSubmit={submit} noValidate>
        <div className={styles.field}>
          <label htmlFor={ids.name}>Engineer&apos;s name</label>
          <input
            id={ids.name}
            value={engineerName}
            onChange={(e) => setName(e.target.value)}
            autoComplete="off"
            maxLength={80}
            aria-invalid={missing === 'name' || undefined}
            aria-describedby={missing === 'name' ? `${ids.name}-error` : undefined}
          />
          {missing === 'name' && (
            <span id={`${ids.name}-error`} className={styles.error}>
              Add the engineer&apos;s name.
            </span>
          )}
        </div>
        <div className={styles.field}>
          <label htmlFor={ids.role}>Role</label>
          <input
            id={ids.role}
            value={role}
            onChange={(e) => setRole(e.target.value)}
            autoComplete="off"
            maxLength={80}
            aria-invalid={missing === 'role' || undefined}
            aria-describedby={missing === 'role' ? `${ids.role}-error` : undefined}
          />
          {missing === 'role' && (
            <span id={`${ids.role}-error`} className={styles.error}>
              Add the engineer&apos;s role.
            </span>
          )}
        </div>
        <div className={styles.field}>
          <label htmlFor={ids.visa}>US visa</label>
          <select id={ids.visa} value={visaType} onChange={(e) => setVisaType(e.target.value)}>
            {VISA_TYPES.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </div>
        <button type="submit" className={`button ${styles.addButton}`} disabled={loading}>
          {loading ? 'Adding…' : 'Add to moves'}
        </button>
      </form>

      {failure && (
        <p className={styles.error} role="alert">
          {failure}
        </p>
      )}
      <div role="status" className={styles.addedWrap}>
        {added && (
          <p className={styles.added}>
            {added.engineer.name} is on the Moves board ({VERDICT_LABEL[added.coverage.verdict]}).
            Next step: {added.currentStep?.label}.{' '}
            <Link href={`/moves?move=${added.id}`}>Open the move</Link>
          </p>
        )}
      </div>
    </section>
  );
}
