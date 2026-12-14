'use client';

import { useMutation } from '@apollo/client/react';
import { useId, useState, type ChangeEvent } from 'react';
import { formatDate, plural } from '@/domain/dates';
import { OFFICE_NAMES } from '@/domain/types';
import {
  MY_MOVE,
  SUBMIT_DOCUMENT,
  type DocumentView,
  type MoveDetail,
  type StepView,
} from '@/graphql/operations';
import { stepGuidance } from '@/lib/engineer-steps';
import { dateRange, shortDate, stepDateText } from '@/lib/format';
import { Countdown } from '../countdown/Countdown';
import { usePreloadedQuery } from '../usePreloadedQuery';
import styles from './MyMove.module.css';

type Data = { today: string; myMove: MoveDetail };

export function MyMove({ preloaded }: { preloaded: Data | null }) {
  const { data, error } = usePreloadedQuery(MY_MOVE, {}, preloaded);

  if (!data) {
    return (
      <div className={`frame ${styles.page}`}>
        <h1 className={styles.title}>My move</h1>
        <p role={error ? 'alert' : undefined}>
          {error ? 'Your move could not be loaded. Refresh the page to try again.' : 'Loading…'}
        </p>
      </div>
    );
  }

  const { today, myMove: move } = data;
  const firstName = move.engineer.name.split(' ')[0];
  const city = OFFICE_NAMES[move.office];
  const step = (key: StepView['key']) => move.steps.find((s) => s.key === key)!;
  const countdowns = [
    { step: step('LANDED'), label: 'Landing in Canada' },
    { step: step('FIRST_DAY'), label: `First day at the ${city} office` },
  ].filter((c) => c.step.status !== 'DONE' && c.step.targetOn);

  return (
    <div className={`frame ${styles.page}`}>
      <h1 className={styles.title}>
        Your move to {city}, {firstName}
      </h1>
      <p className={styles.lede}>
        {move.engineer.role} with Harbourline Payments. Here is where your move stands and what
        comes next.
      </p>

      <div className={styles.top}>
        <NextStep move={move} today={today} />
        {countdowns.length > 0 && (
          <section className={styles.countdowns} aria-labelledby="countdowns-title">
            <h2 id="countdowns-title" className="sr-only">
              Countdowns
            </h2>
            {countdowns.map((c) => (
              <Countdown key={c.step.key} date={c.step.targetOn!} label={c.label} />
            ))}
            <p className={styles.small}>
              Projected dates. They firm up once your work permit is approved.
            </p>
          </section>
        )}
      </div>

      <div className={styles.columns}>
        <Checklist move={move} today={today} />
        <Documents move={move} today={today} />
      </div>
    </div>
  );
}

function NextStep({ move, today }: { move: MoveDetail; today: string }) {
  const current = move.currentStep;
  const needed = move.documents.filter((d) => d.status === 'NEEDED').length;
  const waitingOnDocs =
    needed > 0 && current && ['JOINED_ROSTER', 'PERMIT_FILED'].includes(current.key);

  return (
    <section className={styles.next} aria-labelledby="next-title">
      <h2 id="next-title" className={styles.nextEyebrow}>
        What&apos;s next
      </h2>
      {current ? (
        <>
          <p className={styles.nextStep}>{current.label}</p>
          <p className={styles.nextWhen}>{stepDateText(current, today, move.permitWindow)}</p>
          <p className={styles.nextText}>{stepGuidance(current.key, move.office)}</p>
          {waitingOnDocs && (
            <a className={`button ${styles.nextButton}`} href="#documents">
              Send {plural(needed, 'document')}
            </a>
          )}
        </>
      ) : (
        <p className={styles.nextStep}>Your move is complete.</p>
      )}
      {!move.coverage.confirmed && !move.usStatus.expired && (
        <p className={styles.nextFoot}>
          Your {move.usStatus.visaType} ends {formatDate(move.usStatus.expiresOn)}. The work permit
          is expected between{' '}
          {dateRange(move.permitWindow.earliest, move.permitWindow.latest, today, 'and')}.
        </p>
      )}
    </section>
  );
}

function Checklist({ move, today }: { move: MoveDetail; today: string }) {
  const done = move.steps.filter((s) => s.status === 'DONE').length;
  return (
    <section aria-labelledby="steps-title">
      <div className={styles.sectionHead}>
        <h2 id="steps-title" className={styles.sectionTitle}>
          Your steps
        </h2>
        <p className={styles.small}>
          {done} of {move.steps.length} done
        </p>
      </div>
      <ol className={styles.checklist}>
        {move.steps.map((s) => (
          <li
            key={s.key}
            data-status={s.status}
            aria-current={s.status === 'CURRENT' ? 'step' : undefined}
          >
            <StatusIcon
              status={s.status === 'DONE' ? 'ok' : s.status === 'CURRENT' ? 'now' : 'later'}
            />
            <span className={styles.checkLabel}>
              {s.label}
              <span className="sr-only">
                {s.status === 'DONE' ? ', done' : s.status === 'CURRENT' ? ', next' : ', later'}
              </span>
            </span>
            <span className={styles.checkDate}>{stepDateText(s, today, move.permitWindow)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

const DOC_STATUS: Record<DocumentView['status'], string> = {
  ACCEPTED: 'Accepted',
  IN_REVIEW: 'In review',
  NEEDED: 'Needed',
};

function Documents({ move, today }: { move: MoveDetail; today: string }) {
  const accepted = move.documents.filter((d) => d.status === 'ACCEPTED').length;
  return (
    <section id="documents" aria-labelledby="documents-title" className={styles.documents}>
      <div className={styles.sectionHead}>
        <h2 id="documents-title" className={styles.sectionTitle}>
          Documents
        </h2>
        <p className={styles.small}>
          {accepted} of {move.documents.length} accepted
        </p>
      </div>
      <ul className={styles.docList}>
        {move.documents.map((doc) => (
          <DocumentRow key={doc.id} doc={doc} today={today} />
        ))}
      </ul>
      <p className={styles.small}>
        In this sample only the file name is sent. The file itself stays on your device.
      </p>
    </section>
  );
}

function DocumentRow({ doc, today }: { doc: DocumentView; today: string }) {
  const [submit, { loading }] = useMutation(SUBMIT_DOCUMENT);
  const [failure, setFailure] = useState('');
  const inputId = useId();

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setFailure('');
    try {
      await submit({ variables: { documentId: doc.id, fileName: file.name } });
    } catch {
      setFailure('The file could not be sent. Try again.');
    }
  };

  const sent = doc.updatedOn ? `sent ${shortDate(doc.updatedOn, today)}` : 'sent';
  const detail =
    doc.status === 'ACCEPTED'
      ? doc.updatedOn && shortDate(doc.updatedOn, today)
      : doc.status === 'IN_REVIEW'
        ? doc.fileName
          ? `${doc.fileName}, ${sent}`
          : sent
        : 'not sent yet';

  return (
    <li className={styles.doc} data-status={doc.status}>
      <StatusIcon
        status={doc.status === 'ACCEPTED' ? 'ok' : doc.status === 'IN_REVIEW' ? 'wait' : 'now'}
      />
      <div className={styles.docBody}>
        <span className={styles.docName}>{doc.name}</span>
        <span className={styles.docDetail}>
          <span className={styles.docStatus}>{DOC_STATUS[doc.status]}</span>
          {detail ? `: ${detail}` : ''}
        </span>
        {failure && (
          <span className={styles.error} role="alert">
            {failure}
          </span>
        )}
      </div>
      {doc.status === 'NEEDED' && (
        <label className={`button button--outline ${styles.upload}`} htmlFor={inputId}>
          {loading ? 'Sending…' : 'Send file'}
          <input
            id={inputId}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            className={styles.fileInput}
            onChange={onFile}
            disabled={loading}
            aria-label={`Send ${doc.name}`}
          />
        </label>
      )}
    </li>
  );
}

function StatusIcon({ status }: { status: 'ok' | 'now' | 'wait' | 'later' }) {
  return (
    <svg
      className={styles.icon}
      data-icon={status}
      width="20"
      height="20"
      viewBox="0 0 20 20"
      aria-hidden="true"
      focusable="false"
    >
      {status === 'ok' && (
        <>
          <rect width="20" height="20" />
          <path d="M5 10.5l3.2 3.2L15 6.8" fill="none" stroke="#fff" strokeWidth="2.2" />
        </>
      )}
      {status === 'now' && <rect x="1" y="1" width="18" height="18" fill="none" strokeWidth="2" />}
      {status === 'wait' && (
        <>
          <circle cx="10" cy="10" r="8.5" fill="none" strokeWidth="2" />
          <path d="M10 5.5V10l3 2" fill="none" strokeWidth="2" />
        </>
      )}
      {status === 'later' && (
        <rect x="1" y="1" width="18" height="18" fill="none" strokeWidth="1.5" />
      )}
    </svg>
  );
}
