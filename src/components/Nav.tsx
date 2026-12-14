'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useId } from 'react';
import styles from './Header.module.css';

type Viewer = 'client' | 'engineer';

const LINKS: Record<Viewer, { href: string; label: string }[]> = {
  client: [
    { href: '/moves', label: 'Moves' },
    { href: '/planner', label: 'Gap planner' },
  ],
  engineer: [{ href: '/my-move', label: 'My move' }],
};

const HOME: Record<Viewer, string> = { client: '/moves', engineer: '/my-move' };

export function viewerFor(pathname: string): Viewer {
  return pathname === '/my-move' || pathname.startsWith('/my-move/') ? 'engineer' : 'client';
}

export function Nav() {
  const pathname = usePathname() ?? '/';
  const viewer = viewerFor(pathname);

  return (
    <nav aria-label="Main" className={styles.nav}>
      <ul>
        {LINKS[viewer].map((link) => {
          const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
          return (
            <li key={link.href}>
              <Link href={link.href} aria-current={active ? 'page' : undefined}>
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The demo's role switch: the same move seen by the client and by the engineer. */
export function ViewSwitch() {
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const viewer = viewerFor(pathname);
  const switchId = useId();
  return (
    <div className={styles.viewer}>
      <label htmlFor={switchId}>Viewing as</label>
      <select
        id={switchId}
        value={viewer}
        onChange={(e) => router.push(HOME[e.target.value as Viewer])}
      >
        <option value="client">Client: Harbourline Payments (sample)</option>
        <option value="engineer">Engineer: Priya Raman (sample)</option>
      </select>
    </div>
  );
}
