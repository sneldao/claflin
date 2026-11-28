'use client';

import { memo, useState } from 'react';
import type { useTradingDesk } from '@/lib/trading/useTradingDesk';
import { useDeskAuth } from '@/components/auth/AuthProvider';
import { compactPaperEntry, formatRecordedWhen } from '@/lib/trading/desk-documents';
import type { PaperRecord } from '@/lib/trading/paper-records';
import styles from './WorkingDesk.module.css';
import { countRetrieval } from '@/lib/funnel/client';

/** Renders a branded 1:1 card for the record (server-side fal) and opens a
    prefilled X post with the card + the desk link — the shareable-moment hook. */
function ShareCardButton({ record }: { record: PaperRecord }) {
  const [state, setState] = useState<'idle' | 'working' | 'error'>('idle');
  const entry = compactPaperEntry(record);
  const share = async () => {
    if (state === 'working') return;
    setState('working');
    try {
      const res = await fetch('/api/desk/share-card', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symbol: entry.symbol,
          side: record.quote.intent.side,
          input: `${record.quote.inputAmount} ${record.quote.inputSymbol}`,
          output: `${record.quote.outputAmount} ${record.quote.outputSymbol}`,
          recordedAt: formatRecordedWhen(record.createdAt),
          recordId: record.id,
        }),
      });
      const data = (await res.json().catch(() => null)) as { imageUrl?: string } | null;
      if (!res.ok || !data?.imageUrl) throw new Error('render failed');
      const text = encodeURIComponent(
        `Filed a paper ${record.quote.intent.side} of ${entry.symbol} on the Claflin desk — ${entry.exchange}. Voice-brokered, simulated on Base. ${data.imageUrl} ${window.location.origin}/?desk=hetty #StocksMaxxing @buildonbase`,
      );
      window.open(`https://x.com/intent/tweet?text=${text}`, '_blank', 'noopener');
      setState('idle');
    } catch {
      setState('error');
    }
  };
  return (
    <button type="button" onClick={share} disabled={state === 'working'}>
      {state === 'working' ? 'Rendering card…' : state === 'error' ? 'Card failed — retry' : 'Share card'}
    </button>
  );
}

export const PaperHistory = memo(function PaperHistory({ desk, embedded = false }: { desk: ReturnType<typeof useTradingDesk>; embedded?: boolean }) {
  const { records, focusedRecordId, openRecord, removeRecord } = desk;
  const auth = useDeskAuth();
  if (records.length === 0) return null;

  return <section id={embedded ? undefined : 'paper-history'} className={embedded ? styles.historyEmbed : styles.history} aria-labelledby={embedded ? undefined : 'history-title'}>
    {!embedded && <div>
      <div className={styles.boardHead}>
        <p className={styles.eyebrow}>THE ARCHIVE</p>
        <span className={styles.boardTally}>{records.length === 1 ? '1 ON FILE' : `${records.length} ON FILE`}</span>
      </div>
      <h2 id="history-title">Every filed paper.</h2>
      <p>Simulations, not live positions. Quoted time is secondary to when it was recorded.</p>
    </div>}
    {records.map(record => {
      const entry = compactPaperEntry(record);
      return <article key={record.id} className={styles.record} data-current={record.id === focusedRecordId ? 'true' : 'false'}>
        <div>
          <span>PAPER TRADE · {formatRecordedWhen(record.createdAt)}</span>
          <h3>{entry.symbol} · {entry.action}</h3>
          <p>{entry.exchange}</p>
        </div>
        {!embedded && <button type="button" onClick={() => { countRetrieval(desk.deskId, 'ledger'); openRecord(record.id); }}>Open this record</button>}
        {!embedded && <ShareCardButton record={record} />}
        <details><summary>Record details</summary>
          <p>{record.quote.assumptions}</p>
          <p>Quoted {new Date(record.quote.quotedAt).toLocaleString()} · Recorded {new Date(record.createdAt).toLocaleString()}</p>
          <p>Base block {record.quote.blockNumber} · Pool <code>{record.quote.poolAddress}</code> · Quote {record.id}</p>
          <button type="button" onClick={() => { if (window.confirm(auth.authenticated ? 'Delete this paper record from this browser? The copy on your account is not removed.' : 'Delete this paper record from this browser? This cannot be undone.')) removeRecord(record.id); }}>Delete this paper record</button>
        </details>
      </article>;
    })}
  </section>;
});
