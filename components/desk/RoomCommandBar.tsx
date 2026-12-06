'use client';

import { useState } from 'react';
import styles from './WorkingDesk.module.css';

/**
 * The room's shared typed door — one input primitive in every tape room.
 * Same contract everywhere: type a line, it runs through the same path a
 * tap or spoken line takes. Chips stay the fast path, never the only path.
 */
export function RoomCommandBar({
  label,
  placeholder,
  buttonLabel = 'Send',
  onSubmit,
  disabled = false,
}: {
  label: string;
  placeholder: string;
  buttonLabel?: string;
  onSubmit: (text: string) => void | Promise<void>;
  disabled?: boolean;
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const line = text.trim();
    if (!line || busy || disabled) return;
    setBusy(true);
    try {
      await onSubmit(line);
      setText('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className={styles.jesseCommandBar}
      onSubmit={e => { e.preventDefault(); void submit(); }}
      aria-label={label}
    >
      <label>
        {label}
        <input
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          disabled={busy || disabled}
        />
      </label>
      <button type="submit" className={styles.callButtonSecondary} disabled={busy || disabled || !text.trim()}>
        {busy ? 'Working…' : buttonLabel}
      </button>
    </form>
  );
}
