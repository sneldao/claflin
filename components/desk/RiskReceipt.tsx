'use client';

import type { SlipQuoteLike } from '@/lib/desk/written-slip';
import { shortAddress } from '@/lib/desk/board';
import styles from './WorkingDesk.module.css';

/** One evidence line on the receipt — a reading the quote was priced against. */
export interface RiskReceiptEvidence {
  label: string;
  value: string;
}

export type RiskReceiptMode = 'paper' | 'live';
export type RiskReviewState = 'under-review' | 'filed' | 'lapsed';

const REVIEW_STATE_LABEL: Record<RiskReviewState, string> = {
  'under-review': 'Under review',
  filed: 'Filed — paper record',
  lapsed: 'Lapsed — refresh before deciding',
};

/**
 * The pre-trade evidence/risk receipt: one compact block that binds a quote to
 * its evidence, venue and rail, execution mode, timestamps and review state
 * before any decision. Semantic `<dl>` rows plus data-* attributes keep it
 * machine-readable for agents reading the desk alongside the person.
 */
export function RiskReceipt({
  quote,
  mode,
  reviewState,
  validitySeconds = null,
  venue,
  rail = null,
  blockRef = null,
  evidence = [],
}: {
  quote: SlipQuoteLike & { inputAmount?: string; quotedAt: number };
  mode: RiskReceiptMode;
  reviewState: RiskReviewState;
  validitySeconds?: number | null;
  venue: string;
  rail?: string | null;
  blockRef?: string | null;
  evidence?: RiskReceiptEvidence[];
}) {
  const selling = quote.intent.side === 'sell';
  const spend = selling
    ? `${quote.intent.amount} ${quote.inputSymbol}`
    : `${quote.inputAmount ?? quote.intent.amount} ${quote.inputSymbol}`;
  const quotedAt = new Date(quote.quotedAt);
  const expiresAt = new Date(quote.expiresAt);
  const validLabel = reviewState === 'lapsed'
    ? 'lapsed'
    : validitySeconds != null
      ? `valid until ${expiresAt.toLocaleTimeString()} · ${validitySeconds}s left`
      : `valid until ${expiresAt.toLocaleTimeString()}`;
  return (
    <section
      className={styles.riskReceipt}
      aria-label="Pre-trade evidence and risk receipt"
      data-receipt-id={quote.id}
      data-mode={mode}
      data-review-state={reviewState}
    >
      <div className={styles.riskReceiptHead}>
        <span className={styles.riskReceiptTitle}>Pre-trade risk receipt</span>
        <span className={styles.riskStamp} data-mode={mode}>{mode === 'live' ? 'LIVE' : 'PAPER'}</span>
      </div>
      <dl className={styles.riskRows}>
        <div className={styles.riskRow}>
          <dt>Instruction</dt>
          <dd>{selling ? 'Sell' : 'Buy'} · {spend} → {quote.outputAmount} {quote.outputSymbol}</dd>
        </div>
        <div className={styles.riskRow}>
          <dt>Venue</dt>
          <dd>{venue}</dd>
        </div>
        {rail && (
          <div className={styles.riskRow}>
            <dt>Rail</dt>
            <dd><code title={rail}>{shortAddress(rail)}</code></dd>
          </div>
        )}
        {blockRef && (
          <div className={styles.riskRow}>
            <dt>Chain ref</dt>
            <dd>{blockRef}</dd>
          </div>
        )}
        {evidence.map(row => (
          <div className={styles.riskRow} key={row.label}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
        <div className={styles.riskRow}>
          <dt>Quoted</dt>
          <dd>{quotedAt.toLocaleTimeString()}</dd>
        </div>
        <div className={styles.riskRow}>
          <dt>Validity</dt>
          <dd>{validLabel}</dd>
        </div>
      </dl>
      <div className={styles.riskReceiptFoot}>
        <span className={styles.riskStamp} data-state={reviewState}>{REVIEW_STATE_LABEL[reviewState]}</span>
        <span className={styles.riskReceiptId}>receipt {shortAddress(quote.id)}</span>
      </div>
    </section>
  );
}
