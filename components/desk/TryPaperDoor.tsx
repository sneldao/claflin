'use client';

import { TRY_PAPER_QUOTE } from '@/lib/desk/ui-copy';
import styles from './WorkingDesk.module.css';

/**
 * The blank slip's one-tap door — shared by every tape room so a first
 * touch works the same wherever the visitor lands. It prices the ghost
 * example as written, through the same path a tap or spoken line takes;
 * the surface decides what that path is and passes it as onTry. A surface
 * that doesn't wire onTry renders no door.
 */
export function TryPaperDoor({ onTry }: { onTry: () => void }) {
  return (
    <div className={styles.slipActions}>
      <button type="button" className={styles.secondary} onClick={onTry}>
        {TRY_PAPER_QUOTE}
      </button>
    </div>
  );
}
