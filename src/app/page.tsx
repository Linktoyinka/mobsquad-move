import Link from 'next/link';
import styles from './page.module.css';

const GUIDE = [
  {
    title: 'Find the gaps',
    text: 'On the Moves board, choose Gap. Two engineers could lose their US visa before their Canadian work permit arrives, and the board says by how many days.',
    href: '/moves',
    cta: 'Open the board',
  },
  {
    title: 'Move a step forward',
    text: 'Open Priya Raman and mark Work permit filed done. Filing today pulls her permit window in, and her row changes from Tight to Covered.',
    href: '/moves?move=mv-priya-raman',
    cta: "Open Priya's move",
  },
  {
    title: 'Plan the next engineer',
    text: 'In the Gap planner, enter a US visa end date and a filing date. It gives the latest safe filing date and one plain recommendation. Add the engineer to the board from there.',
    href: '/planner',
    cta: 'Open the planner',
  },
  {
    title: 'See it as the engineer',
    text: "Switch Viewing as to Priya. She sees what's next, a countdown to landing and to her first day at the office, and the documents still needed.",
    href: '/my-move',
    cta: "Open Priya's view",
  },
];

export default function Welcome() {
  return (
    <>
      <section className={`frame ${styles.intro}`} aria-labelledby="welcome-title">
        <p className={styles.kicker}>
          <span aria-hidden="true">{'// '}</span>MobSquad Move
        </p>
        <h1 id="welcome-title" className={styles.title}>
          Every engineer&apos;s move to Canada, in one live view.
        </h1>
        <p className={styles.lede}>
          MobSquad promises a Canadian work permit in about six to eight weeks. Today a client
          can&apos;t see where each engineer is in that journey, and an engineer can&apos;t see what
          comes next. Move is that missing view.
        </p>
        <ul className={styles.points}>
          <li>
            <strong>For the client:</strong> each engineer&apos;s US visa end date against their
            permit window, so delivery never stops.
          </li>
          <li>
            <strong>For the engineer:</strong> the next step, the documents still needed, and the
            days until they land.
          </li>
        </ul>
        <div className={styles.actions}>
          <Link className="button" href="/moves">
            Open the client board
          </Link>
          <Link className="button button--outline" href="/my-move">
            See Priya&apos;s move
          </Link>
        </div>
        <p className={styles.sample}>
          Harbourline Payments and Priya Raman are sample data. Everything you change is real until
          the demo server restarts.
        </p>
      </section>

      <section className={styles.guide} aria-labelledby="guide-title">
        <div className="frame">
          <h2 id="guide-title" className={styles.guideTitle}>
            Try it in four steps
          </h2>
          <ol className={styles.steps}>
            {GUIDE.map((step, i) => (
              <li key={step.title} className={styles.step}>
                <span className={styles.number} aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <h3 className={styles.stepTitle}>{step.title}</h3>
                <p>{step.text}</p>
                <Link href={step.href} className={styles.stepLink}>
                  {step.cta}
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
