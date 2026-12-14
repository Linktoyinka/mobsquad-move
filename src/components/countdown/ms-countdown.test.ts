import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { clock, countdownParts, defineMsCountdown, startOfLocalDay } from './ms-countdown';

const NOW = new Date(2026, 11, 14, 10, 30).getTime(); // Dec 14, 2026, 10:30 local

beforeAll(() => defineMsCountdown());

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  clock.now = () => Date.now();
});

function mount(attrs: Record<string, string>) {
  clock.now = () => NOW;
  const el = document.createElement('ms-countdown');
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  document.body.append(el);
  return el;
}

/** The visible text in the shadow root, word by word (the <style> left out). */
function text(el: Element): string {
  const walker = document.createTreeWalker(el.shadowRoot!, NodeFilter.SHOW_TEXT);
  const words: string[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement?.tagName !== 'STYLE') words.push(node.textContent ?? '');
  }
  return words.join(' ').replace(/\s+/g, ' ').trim();
}

describe('countdownParts', () => {
  it('splits the time left into days, hours and minutes, rounding minutes up', () => {
    const target = new Date(2026, 11, 16, 0, 0);
    expect(countdownParts(target, NOW)).toEqual({ days: 1, hours: 13, minutes: 30, done: false });
    expect(countdownParts(target, target.getTime() - 1)).toMatchObject({ days: 0, minutes: 1 });
  });

  it('is done once the date has started', () => {
    const target = new Date(2026, 11, 14);
    expect(countdownParts(target, NOW)).toEqual({ days: 0, hours: 0, minutes: 0, done: true });
  });

  it('reads only real dates', () => {
    expect(startOfLocalDay('2027-02-27')?.getDate()).toBe(27);
    expect(startOfLocalDay('2027-02-30')).toBeNull();
    expect(startOfLocalDay('soon')).toBeNull();
    expect(startOfLocalDay(null)).toBeNull();
  });
});

describe('<ms-countdown>', () => {
  it('renders into its own shadow root and describes itself for screen readers', () => {
    const el = mount({ date: '2027-02-27', label: 'Landing in Canada' });
    expect(el.shadowRoot).not.toBeNull();
    expect(el.children).toHaveLength(0);
    expect(text(el)).toBe('Landing in Canada 74 days Sat, Feb 27, 2027');
    expect(el).toHaveAttribute('aria-label', 'Landing in Canada: in 74 days, on Sat, Feb 27, 2027');
    expect(el).toHaveAttribute('role', 'group');
  });

  it('adds hours and minutes in the last week', () => {
    const el = mount({ date: '2026-12-17', label: 'First day' });
    expect(text(el)).toBe('First day 2 days 13 hr 30 min Thu, Dec 17, 2026');
  });

  it('says Today once the date arrives', () => {
    const el = mount({ date: '2026-12-14', label: 'First day' });
    expect(text(el)).toBe('First day Today Mon, Dec 14, 2026');
  });

  it('copes with a missing or broken date', () => {
    const el = mount({ label: 'Landing in Canada' });
    expect(text(el)).toBe('Landing in Canada Date to be confirmed');
    el.setAttribute('date', 'next spring');
    expect(text(el)).toBe('Landing in Canada Date to be confirmed');
  });

  it('re-renders when its attributes change', () => {
    const el = mount({ date: '2027-02-27', label: 'Landing in Canada' });
    el.setAttribute('date', '2027-03-02');
    el.setAttribute('label', 'First day at the Toronto office');
    expect(text(el)).toBe('First day at the Toronto office 77 days Tue, Mar 2, 2027');
  });

  it('ticks while connected and stops when removed', () => {
    vi.useFakeTimers();
    let now = NOW;
    const el = mount({ date: '2026-12-16', label: 'First day' });
    clock.now = () => now;
    now += 60 * 60_000;
    vi.advanceTimersByTime(30_000);
    expect(text(el)).toContain('1 day 12 hr 30 min');

    el.remove();
    now += 60 * 60_000;
    vi.advanceTimersByTime(60_000);
    expect(text(el)).toContain('1 day 12 hr 30 min');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('can be defined twice without throwing', () => {
    expect(() => defineMsCountdown()).not.toThrow();
  });
});
