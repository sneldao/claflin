'use client';

import { useState } from 'react';
import { DESK_FILMS } from '@/lib/desk-films';
import type { HouseDeskId } from '@/lib/house';
import { FilmOverlay } from './FilmOverlay';
import styles from './WorkingDesk.module.css';

/**
 * A quiet door to a broker's character reel — the hook, the length, and
 * the button that opens the overlay. Mounts no video until the caller
 * asks; lives in the rooms' about folds now that the foyer cards are gone.
 */
export function ReelDoor({ deskId }: { deskId: Extract<HouseDeskId, 'hetty' | 'jesse' | 'tennie'> }) {
  const film = DESK_FILMS[deskId];
  const [watching, setWatching] = useState(false);
  if (!film) return null;
  return (
    <>
      <p>{film.hook}</p>
      <button type="button" className={styles.secondary} onClick={() => setWatching(true)}>
        Run the reel · {film.length}
      </button>
      {watching && <FilmOverlay film={film} onClose={() => setWatching(false)} />}
    </>
  );
}
