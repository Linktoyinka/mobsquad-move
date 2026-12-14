/**
 * <ms-countdown date="2027-02-27" label="Landing in Canada"></ms-countdown>
 *
 * A framework-free custom element with its own shadow DOM, so any MobSquad page (React,
 * WordPress or plain HTML) can drop it in. It counts down to the start of `date` in the
 * visitor's time zone, refreshes every 30 seconds while on the page, and stops its timer when
 * removed. Colours and font come from the page through CSS custom properties.
 */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TICK_MS = 30_000;

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  /** True once the date has started. */
  done: boolean;
}

/** Midnight at the start of an ISO date, in local time. Null for anything that isn't a date. */
export function startOfLocalDay(iso: string | null): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  if (!m) return null;
  const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return date.getMonth() === Number(m[2]) - 1 ? date : null;
}

export function countdownParts(target: Date, now: number): CountdownParts {
  const ms = target.getTime() - now;
  if (ms <= 0) return { days: 0, hours: 0, minutes: 0, done: true };
  const totalMinutes = Math.ceil(ms / 60_000);
  return {
    days: Math.floor(totalMinutes / 1440),
    hours: Math.floor((totalMinutes % 1440) / 60),
    minutes: totalMinutes % 60,
    done: false,
  };
}

function longDate(d: Date): string {
  return `${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

function unit(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

const STYLE = `
  :host {
    display: block;
    font: inherit;
    color: var(--ms-countdown-ink, #342f35);
  }
  :host([hidden]) { display: none; }
  .label { display: block; font-weight: 600; }
  .value {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 14px;
    margin: 2px 0 0;
    line-height: 1.1;
  }
  .part { white-space: nowrap; color: var(--ms-countdown-muted, #5e5a60); }
  .num {
    font-size: var(--ms-countdown-size, 44px);
    font-weight: 700;
    color: var(--ms-countdown-accent, #57257d);
    font-variant-numeric: tabular-nums;
  }
  .part:not(:first-child) .num { font-size: calc(var(--ms-countdown-size, 44px) * 0.55); }
  .date { display: block; margin-top: 4px; font-size: 0.9em; color: var(--ms-countdown-muted, #5e5a60); }
  .done { font-size: calc(var(--ms-countdown-size, 44px) * 0.6); font-weight: 700; color: var(--ms-countdown-accent, #57257d); }
`;

/** The clock the element reads; tests replace it. */
export const clock = { now: () => Date.now() };

export function defineMsCountdown(): void {
  if (typeof window === 'undefined' || customElements.get('ms-countdown')) return;

  class MsCountdown extends HTMLElement {
    static observedAttributes = ['date', 'label'];
    private timer: ReturnType<typeof setInterval> | null = null;
    private readonly root: ShadowRoot;

    constructor() {
      super();
      this.root = this.attachShadow({ mode: 'open' });
    }

    connectedCallback() {
      this.render();
      this.timer ??= setInterval(() => this.render(), TICK_MS);
    }

    disconnectedCallback() {
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
    }

    attributeChangedCallback() {
      if (this.isConnected) this.render();
    }

    render() {
      const label = this.getAttribute('label') ?? '';
      const target = startOfLocalDay(this.getAttribute('date'));
      const doc = this.root;
      doc.replaceChildren();
      const style = document.createElement('style');
      style.textContent = STYLE;
      doc.append(style);

      const labelEl = document.createElement('span');
      labelEl.className = 'label';
      labelEl.textContent = label;
      doc.append(labelEl);

      if (!target) {
        const value = document.createElement('span');
        value.className = 'date';
        value.textContent = 'Date to be confirmed';
        doc.append(value);
        this.setAttribute('aria-label', `${label}: date to be confirmed`);
        return;
      }

      const parts = countdownParts(target, clock.now());
      const value = document.createElement('p');
      value.className = 'value';
      if (parts.done) {
        const done = document.createElement('span');
        done.className = 'done';
        done.textContent = 'Today';
        value.append(done);
      } else {
        const shown: [number, string, string][] = [[parts.days, 'day', 'days']];
        // Hours and minutes only matter in the last week.
        if (parts.days < 7) shown.push([parts.hours, 'hr', 'hr'], [parts.minutes, 'min', 'min']);
        for (const [n, one, many] of shown) {
          const part = document.createElement('span');
          part.className = 'part';
          const num = document.createElement('span');
          num.className = 'num';
          num.textContent = String(n);
          part.append(num, ` ${n === 1 ? one : many}`);
          value.append(part);
        }
      }
      doc.append(value);

      const date = document.createElement('span');
      date.className = 'date';
      date.textContent = longDate(target);
      doc.append(date);

      this.setAttribute('role', 'group');
      this.setAttribute(
        'aria-label',
        parts.done
          ? `${label}: today, ${longDate(target)}`
          : `${label}: in ${unit(parts.days, 'day', 'days')}, on ${longDate(target)}`,
      );
    }
  }

  customElements.define('ms-countdown', MsCountdown);
}
