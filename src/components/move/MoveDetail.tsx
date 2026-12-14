'use client';

import { useMutation } from '@apollo/client/react';
import { useId, useRef, useState, type FormEvent } from 'react';
import { addDays, formatDate } from '@/domain/dates';
import { OFFICE_NAMES } from '@/domain/types';
import {
  ADD_NOTE,
  MARK_STEP_DONE,
  MOVE_BY_ID,
  type MoveDetail as MoveDetailData,
  type StepView,
} from '@/graphql/operations';
import {
  coverageDetail,
  coverageSentence,
  shortDate,
  stepDateText,
  VERDICT_LABEL,
} from '@/lib/format';
import { CoverageStrip } from '../board/CoverageStrip';
import { usePreloadedQuery } from '../usePreloadedQuery';
import styles from './MoveDetail.module.css';

type Preloaded = { today: string; move: MoveDetailData | null } | null;

const NOTE_MAX = 500;

function errorMessage(error: unknown): string {
  if (
    error &&
    typeof error === 'object' &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error.message;
  }
  return 'Something went wrong. Try again.';
}

export function MoveDetail({
  id,
  today: todayHint,
  variant,
  preloaded = null,
  onClose,
}: {
  id: string;
  today?: string;
  variant: 'drawer' | 'page';
  preloaded?: Preloaded;
  onClose?: () => void;
}) {
  const { data, error, loading } = usePreloadedQuery(MOVE_BY_ID, { id }, preloaded, {
    returnPartialData: true,
  });
  const move = data?.move as Partial<MoveDetailData> | null | undefined;
  const today = data?.today ?? todayHint ?? '';
  const titleId = `move-${id}-title`;
  const Title = variant === 'page' ? 'h1' : 'h2';
  const Sub = variant === 'page' ? 'h2' : 'h3';

  if (!move?.engineer || !today) {
    return (
      <div className={styles.detail}>
        <div className={styles.top}>
          <Title id={titleId} className={styles.name}>
            {loading ? 'Loading move…' : 'Move not found'}
          </Title>
          {onClose && <CloseButton onClose={onClose} />}
        </div>
        {!loading && (
          <p role={error ? 'alert' : undefined}>
            {error
              ? 'This move could not be loaded. Try again in a moment.'
              : 'There is no move with this link. It may have been removed.'}
          </p>
        )}
      </div>
    );
  }

  const summary = move as MoveDetailData;
  const scaleEnd = addDays(
    summary.permitWindow.latest > summary.usStatus.expiresOn
      ? summary.permitWindow.latest
      : summary.usStatus.expiresOn,
    10,
  );

  return (
    <div className={styles.detail}>
      <div className={styles.top}>
        <div>
          <Title id={titleId} className={styles.name}>
            {summary.engineer.name}
          </Title>
          <p className={styles.role}>
            {summary.engineer.role}, {OFFICE_NAMES[summary.office]} office
          </p>
        </div>
        {onClose && <CloseButton onClose={onClose} />}
      </div>

      <section className={styles.coverage} aria-labelledby={`${titleId}-coverage`}>
        <Sub
          id={`${titleId}-coverage`}
          className={styles.verdict}
          data-verdict={summary.coverage.verdict}
        >
          {VERDICT_LABEL[summary.coverage.verdict]}
          <span className={styles.verdictDetail}>{coverageDetail(summary.coverage, today)}</span>
        </Sub>
        <p>{coverageSentence(summary, today)}</p>
        {!summary.coverage.confirmed && (
          <figure className={styles.chart}>
            <CoverageStrip move={summary} scale={{ start: today, end: scaleEnd }} large />
            <figcaption className={styles.chartAxis}>
              <span>Today</span>
              <span>
                {summary.usStatus.visaType} ends {shortDate(summary.usStatus.expiresOn, today)}
              </span>
              <span>{shortDate(scaleEnd, today)}</span>
            </figcaption>
          </figure>
        )}
      </section>

      {move.steps ? (
        <Timeline move={summary} today={today} Sub={Sub} />
      ) : (
        <p className={styles.pending}>Loading the timeline…</p>
      )}

      {move.notes ? <Notes move={summary} today={today} Sub={Sub} /> : null}
    </div>
  );
}

function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button type="button" className={styles.close} onClick={onClose} aria-label="Close move">
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
        <path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="2.2" />
      </svg>
    </button>
  );
}

function Timeline({ move, today, Sub }: { move: MoveDetailData; today: string; Sub: 'h2' | 'h3' }) {
  const [markDone, { loading }] = useMutation(MARK_STEP_DONE);
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const headingId = useId();

  const complete = async (step: StepView) => {
    setFailure('');
    setMessage('');
    try {
      await markDone({ variables: { moveId: move.id, step: step.key } });
      setMessage(`${step.label} marked done ${formatDate(today)}.`);
    } catch (error) {
      setFailure(errorMessage(error));
    }
  };

  return (
    <section className={styles.section} aria-labelledby={headingId}>
      <Sub id={headingId} className={styles.sectionTitle}>
        Steps
      </Sub>
      <ol className={styles.timeline}>
        {move.steps.map((step) => (
          <li
            key={step.key}
            className={styles.step}
            data-status={step.status}
            aria-current={step.status === 'CURRENT' ? 'step' : undefined}
          >
            <span className={styles.marker} aria-hidden="true" />
            <div className={styles.stepBody}>
              <span className={styles.stepLabel}>
                {step.label}
                <span className="sr-only">
                  {step.status === 'DONE'
                    ? ', done'
                    : step.status === 'CURRENT'
                      ? ', current step'
                      : ', not started'}
                </span>
              </span>
              <span className={styles.stepDate}>
                {stepDateText(step, today, move.permitWindow)}
              </span>
              {step.status === 'CURRENT' && (
                <button
                  type="button"
                  className={`button ${styles.markDone}`}
                  onClick={() => complete(step)}
                  disabled={loading}
                >
                  {loading ? 'Saving…' : 'Mark step done'}
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
      <p className={styles.status} role="status">
        {message}
      </p>
      {failure && (
        <p className={styles.error} role="alert">
          {failure}
        </p>
      )}
    </section>
  );
}

function Notes({ move, today, Sub }: { move: MoveDetailData; today: string; Sub: 'h2' | 'h3' }) {
  const [addNote, { loading }] = useMutation(ADD_NOTE);
  const [text, setText] = useState('');
  const [on, setOn] = useState(today);
  const [failure, setFailure] = useState('');
  const textRef = useRef<HTMLTextAreaElement>(null);
  const headingId = useId();
  const textId = useId();
  const dateId = useId();
  const countId = useId();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFailure('');
    if (!text.trim()) {
      setFailure('Write something before adding the note.');
      textRef.current?.focus();
      return;
    }
    try {
      await addNote({ variables: { moveId: move.id, text, on: on || null } });
      setText('');
    } catch (error) {
      setFailure(errorMessage(error));
    }
  };

  return (
    <section className={styles.section} aria-labelledby={headingId}>
      <Sub id={headingId} className={styles.sectionTitle}>
        Notes
      </Sub>
      <form className={styles.noteForm} onSubmit={submit} noValidate>
        <div className={styles.noteFields}>
          <label htmlFor={textId}>Note</label>
          <textarea
            id={textId}
            ref={textRef}
            rows={3}
            maxLength={NOTE_MAX}
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-describedby={countId}
            aria-invalid={failure ? true : undefined}
            placeholder="What changed, and what happens next"
          />
          <span id={countId} className={styles.counter}>
            {text.length} of {NOTE_MAX} characters
          </span>
        </div>
        <div className={styles.noteActions}>
          <label htmlFor={dateId}>Date</label>
          <input id={dateId} type="date" value={on} onChange={(e) => setOn(e.target.value)} />
          <button type="submit" className="button" disabled={loading}>
            {loading ? 'Adding…' : 'Add note'}
          </button>
        </div>
        {failure && (
          <p className={styles.error} role="alert">
            {failure}
          </p>
        )}
      </form>
      {move.notes.length === 0 ? (
        <p className={styles.pending}>No notes yet.</p>
      ) : (
        <ol className={styles.notes}>
          {move.notes.map((note) => (
            <li key={note.id} className={styles.note}>
              <p className={styles.noteMeta}>
                <time dateTime={note.on}>{formatDate(note.on)}</time>
                <span aria-hidden="true"> {'//'} </span>
                <span className="sr-only">, </span>
                {note.author}
              </p>
              <p>{note.text}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
