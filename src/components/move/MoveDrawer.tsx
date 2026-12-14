'use client';

import { useEffect, useRef, type MouseEvent } from 'react';
import { MoveDetail } from './MoveDetail';
import styles from './MoveDrawer.module.css';

/** A modal side panel built on <dialog>: focus stays inside, Esc closes, focus goes back. */
export function MoveDrawer({
  id,
  today,
  onClose,
}: {
  id: string;
  today: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement as HTMLElement | null;
    if (dialog && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }
    document.documentElement.classList.add(styles.locked!);
    return () => {
      document.documentElement.classList.remove(styles.locked!);
      opener?.focus?.();
    };
  }, []);

  // A click on the backdrop lands on the dialog element itself.
  const onClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) onClose();
  };

  return (
    <dialog
      ref={ref}
      className={styles.drawer}
      aria-labelledby={`move-${id}-title`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={onClick}
    >
      <div className={styles.panel}>
        <MoveDetail key={id} id={id} today={today} variant="drawer" onClose={onClose} />
      </div>
    </dialog>
  );
}
