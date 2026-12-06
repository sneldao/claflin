'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { DeskObjects } from './BrokerageRoom';
import { DeskRoom } from './DeskRoom';
import { EvidenceDelta, EvidencePanel, EvidenceRow } from './EvidencePanel';
import { ModeStamp } from './ModeStamp';
import { TickerTape } from './TickerTape';
import { BlotterHearables } from './BlotterHearables';
import { RoomCommandBar } from './RoomCommandBar';
import { RoomTicket } from './RoomTicket';
import { WrittenSlip } from './WrittenSlip';
import { LastFilingLine } from './LastFilingLine';
import { ReelDoor } from './ReelDoor';
import { useLatestFiling } from '@/lib/trading/useLatestFiling';
import { RING_EXAMPLES } from '@/lib/desk/ui-copy';
import { TENNIE_VOCAB, slipValidity, type SlipQuoteLike } from '@/lib/desk/written-slip';
import { countRetrieval } from '@/lib/funnel/client';
import { useReferenceMarks } from '@/lib/trading/useReferenceMarks';
import { useReviewClock } from '@/lib/trading/useReviewClock';
import { offeringCoversDesk, offeringForId } from '@/lib/desk/offerings';
import { ROBINHOOD_INSTRUMENTS, getRobinhoodInstrument } from '@/lib/robinhood/catalog';
import type { RobinhoodEvidence } from '@/lib/robinhood/duplex';
import type { RobinhoodInstrument, RobinhoodInstrumentId, TennieDraft } from '@/lib/robinhood/contracts';
import type { TenniePaperRecord } from '@/lib/robinhood/paper';
import type { useTradingDesk } from '@/lib/trading/useTradingDesk';
import styles from './WorkingDesk.module.css';

/* The blank slip's one-tap door line — the Tesla hearable, resolved from the
   shared blotter vocabulary so the door never drifts from what the desk
   hears. It drafts a full paper slip through the same tap path. */
const TENNIE_TRY_LINE = RING_EXAMPLES.tennie.find(line => /tesla/i.test(line))
  ?? 'price 100 USDG of Tesla';

type Desk = ReturnType<typeof useTradingDesk>;

const TennieCall = dynamic(() => import('./TennieCall').then(m => m.TennieCall), { ssr: false });

function money(value: string | null | undefined): string {
  if (!value) return '—';
  const n = Number(value);
  if (!Number.isFinite(n)) return value;
  return n >= 100 ? n.toFixed(2) : n.toPrecision(4);
}

function mid(a: string | null, b: string | null): string | null {
  const x = a === null ? NaN : Number(a);
  const y = b === null ? NaN : Number(b);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return String((x + y) / 2);
}

/** Issuer-declared session board, as one short source suffix. */
function sessionNote(sessions: RobinhoodEvidence['issuerSessions']): string {
  if (!sessions) return '';
  const { market, extended, overnight } = sessions;
  if (market === 'tradable' && extended === 'tradable' && overnight === 'tradable') return ' · all sessions tradable';
  if (market === 'untradable' && extended === 'untradable' && overnight === 'untradable') return ' · issuer: untradable this session';
  return ` · market ${market} · extended ${extended} · overnight ${overnight}`;
}

/** The three-way tape as presented at review or filed: issuer / onchain / venue. */
function TriplexEvidence({ evidence }: { evidence: RobinhoodEvidence }) {
  return (
    <EvidencePanel
      titleId="tennie-evidence"
      eyebrow="THREE-WAY TAPE"
      title="Issuer, onchain, venue"
      status={evidence.status === 'comparable' ? 'ready' : 'unavailable'}
      body={(
        <>
          <EvidenceRow
            label="Issuer"
            value={evidence.issuer
              ? `$${money(mid(evidence.issuer.tokenBid, evidence.issuer.tokenAsk))}`
              : 'No issuer reading'}
            source={`Robinhood rhj${evidence.issuer?.halted ? ' · trading halt' : ''}${sessionNote(evidence.issuerSessions)}`}
          />
          <EvidenceRow
            label="Onchain"
            value={evidence.onchain ? `$${money(evidence.onchain.priceUsd)}` : 'No onchain reading'}
            source={`Chainlink on 4663${evidence.onchain?.status === 'stale' ? ' · stale' : ''}`}
          />
          <EvidenceRow
            label="Venue"
            value={evidence.venue ? `$${money(evidence.venue.midPriceUsd)}` : 'No venue reading'}
            source="Lighter book"
          />
          <EvidenceDelta bps={evidence.venueVsOnchainBps ?? evidence.onchainVsIssuerBps ?? evidence.venueVsIssuerBps} />
          {evidence.reasonCodes.length > 0 && (
            <p className={styles.notice}>{evidence.reasonCodes.join(' · ')}</p>
          )}
        </>
      )}
      about={<p>{evidence.disclaimer}</p>}
    />
  );
}

function recordLine(record: TenniePaperRecord): string {
  const { quote, instrumentSnapshot } = record;
  const sym = instrumentSnapshot.symbol;
  return quote.intent.side === 'buy'
    ? `Bought ${money(quote.outputAmount)} ${sym} for ${money(quote.inputAmount)} USDG`
    : `Sold ${money(quote.inputAmount)} ${sym} for ${money(quote.outputAmount)} USDG`;
}

function TennieRecordView({ record, onClose, onRemove }: {
  record: TenniePaperRecord;
  onClose: () => void;
  onRemove: (id: string) => void;
}) {
  const { quote } = record;
  return (
    <section className={styles.ticket} aria-labelledby="tennie-record-title" data-ticket-view="record">
      <div className={styles.paperTop}>
        <span>FILED PAPER · TENNIE</span>
        <span className={styles.paperNumber}>{record.id.slice(0, 8)}</span>
      </div>
      <h1 id="tennie-record-title">{recordLine(record)}</h1>
      <div className={styles.ticketSurface}>
        <p>Filed {new Date(record.createdAt).toLocaleString()} — a paper record, never a live order.</p>
        <p>Venue: Lighter book {quote.book.marketId} on Robinhood Chain · filled {quote.book.filledFully ? 'in full' : 'partly'} across {quote.book.levelsConsumed} {quote.book.levelsConsumed === 1 ? 'level' : 'levels'}.</p>
        {quote.shareEquivalent && <p>Share equivalent at filing: {quote.shareEquivalent} underlying {record.instrumentSnapshot.underlyingSymbol}.</p>}
        {record.evidence && <TriplexEvidence evidence={record.evidence} />}
        <p className={styles.notice}>{quote.assumptions}</p>
        <div className={styles.slipActions}>
          <button type="button" className={styles.primary} onClick={onClose}>Back to the desk</button>
          <button type="button" className={styles.secondary} onClick={() => { onRemove(record.id); }}>Remove this record</button>
        </div>
      </div>
    </section>
  );
}

/**
 * Tennie's desk — Robinhood Chain stock tokens, paper only. Pick a token,
 * size it in USDG (or tokens to sell), get a Lighter orderbook estimate,
 * review the three-way tape, file a paper record. No voice line, no live
 * path — by design (docs/PRODUCT.md §5).
 */
export function TennieDeskSurface({ desk }: { desk: Desk }) {
  const tennie = desk.tennie;
  const marks = useReferenceMarks('tennie');
  const reviewNow = useReviewClock(tennie.state.stage === 'review');

  const viewed = tennie.viewedRecordId
    ? tennie.records.find(record => record.id === tennie.viewedRecordId) ?? null
    : null;

  /* Entry context applies once per entry: an offering names the instrument;
     a carried instruction names side and amount. */
  const entryOffering = desk.entryOfferingId ? offeringForId(desk.entryOfferingId) : null;
  const entryInstrumentId = entryOffering
    && offeringCoversDesk(entryOffering, 'tennie')
    && ROBINHOOD_INSTRUMENTS.some(instrument => instrument.id === entryOffering.instrumentId)
    ? entryOffering.instrumentId as RobinhoodInstrumentId
    : null;
  const entryIntent = desk.entryIntent;
  const entryGen = desk.entryGen;
  const edit = tennie.edit;
  useEffect(() => {
    if (!entryInstrumentId && !entryIntent?.side && !entryIntent?.amount) return;
    edit({
      ...(entryInstrumentId ? { instrumentId: entryInstrumentId } : {}),
      ...(entryIntent?.side ? { side: entryIntent.side } : {}),
      ...(entryIntent?.amount ? { amount: entryIntent.amount } : {}),
    });
  }, [entryGen, entryInstrumentId, entryIntent, edit]);

  const instrument: RobinhoodInstrument | null = tennie.state.draft.instrumentId
    ? (() => { try { return getRobinhoodInstrument(tennie.state.draft.instrumentId); } catch { return null; } })()
    : null;

  const quote = tennie.state.stage === 'review' || tennie.state.stage === 'saved' ? tennie.state.quote : null;
  const validity = quote ? slipValidity(quote.expiresAt, reviewNow) : null;

  const complete = Boolean(tennie.state.draft.instrumentId && tennie.state.draft.side && tennie.state.draft.amount);
  const venueGap = Number(tennie.state.evidence?.venueVsOnchainBps ?? NaN);
  const showCrossDesk = Number.isFinite(venueGap) && Math.abs(venueGap) >= 50;
  const filing = useLatestFiling();
  const tennieBlank = tennie.state.stage === 'draft' && !tennie.state.draft.instrumentId && !tennie.state.draft.amount;
  const [hearNote, setHearNote] = useState<string | null>(null);

  /* The slip's own words — the shared sentence grammar in Tennie's
     vocabulary: Lighter venue, USDG spend, token-quantity sells. Names
     shed the catalog's '• Robinhood Token' suffix the way the old ticket
     did, so the sentence reads 'Tesla (TSLA)', never the catalog line. */
  const shortName = (name: string) => name.replace(/ • Robinhood Token$/, '');
  const slipInstruments = ROBINHOOD_INSTRUMENTS.map(entry => ({
    id: entry.id,
    symbol: entry.symbol,
    name: shortName(entry.name),
  }));
  const slipInstrument = instrument
    ? { symbol: instrument.symbol, name: shortName(instrument.name) }
    : null;
  const slipQuote: SlipQuoteLike | null = quote ? {
    id: quote.id,
    intent: {
      instrumentId: tennie.state.draft.instrumentId ?? quote.intent.instrumentId,
      side: quote.intent.side,
      amount: quote.intent.amount,
    },
    inputSymbol: quote.inputSymbol,
    outputSymbol: quote.outputSymbol,
    outputAmount: quote.outputAmount,
    expiresAt: quote.expiresAt,
    assumptions: quote.assumptions,
  } : null;
  /* WrittenSlip's editors speak the full partial — the desk keeps only
     its three draft fields and implies the unit from the side. */
  const onSlipEdit = (partial: Partial<TennieDraft>) => {
    tennie.edit({
      ...(partial.instrumentId !== undefined ? { instrumentId: partial.instrumentId } : {}),
      ...(partial.side !== undefined ? { side: partial.side } : {}),
      ...(partial.amount !== undefined ? { amount: partial.amount } : {}),
    });
  };
  const filedAt = quote
    ? tennie.records.find(record => record.quote.id === quote.id)?.createdAt ?? null
    : null;
  const ticketView = tennieBlank ? 'blank'
    : tennie.state.stage === 'review' ? 'review'
    : tennie.state.stage === 'saved' ? 'receipt'
    : 'draft';
  const applyTennieHearable = (line: string) => {
    const lower = line.toLowerCase();
    const byUnderlying = (sym: string) => ROBINHOOD_INSTRUMENTS.find(i => i.underlyingSymbol === sym) ?? null;
    if (lower.includes('apple')) {
      const found = byUnderlying('AAPL');
      if (found) tennie.edit({ instrumentId: found.id });
      setHearNote('Picked Apple — size it below and read the three-way tape.');
      document.getElementById('instruction')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (lower.includes('tesla')) {
      const found = byUnderlying('TSLA');
      if (found) tennie.edit({ instrumentId: found.id, side: 'buy', amount: '100' });
      setHearNote('Drafted 100 USDG of Tesla — request the estimate when ready.');
      document.getElementById('instruction')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      /* Typed lines share this path: name any listed token and an amount
         and the slip drafts it — same desk, same answer. */
      const found = ROBINHOOD_INSTRUMENTS.find(i =>
        lower.includes(i.symbol.toLowerCase()) ||
        lower.includes(i.underlyingSymbol.toLowerCase()) ||
        lower.includes(i.name.toLowerCase().split(' ')[0]),
      ) ?? null;
      if (found) {
        const amount = line.match(/([0-9]+(?:\.[0-9]+)?)/)?.[1] ?? '';
        const side = lower.includes('sell') ? 'sell' as const : 'buy' as const;
        tennie.edit({ instrumentId: found.id, side, ...(amount ? { amount } : {}) });
        setHearNote(amount
          ? `Drafted ${amount} USDG of ${found.name.replace(/ • Robinhood Token$/, '')} — request the estimate when ready.`
          : `Picked ${found.name.replace(/ • Robinhood Token$/, '')} — size it below and read the three-way tape.`);
        document.getElementById('instruction')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      setHearNote('The three-way tape is below — issuer, onchain, venue side by side.');
      document.getElementById('tennie-ticket-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <DeskRoom
      deskId="tennie"
      activeDesk={desk.activeDesk}
      open={desk.open}
      onSwitchDesk={desk.switchDesk}
      onLeaveDesk={desk.leaveDesk}
      tape={marks.result ? (marks.result.marks.some(m => m.reference.status === 'observed') ? 'fresh' : 'stale') : undefined}
      tapeAt={marks.result?.asOf ?? null}
      filedAt={tennie.foreground.kind === 'receipt'
        ? tennie.records.find(record => record.id === tennie.foreground.recordId)?.createdAt ?? null
        : null}
    >
      <ModeStamp
        live={false}
        hint="Lighter estimates · no funds move · kept in this browser. Stock tokens carry issuer eligibility terms."
        market="ROBINHOOD CHAIN · TENNIE"
      />
      <div className={styles.grid}>
        <div className={styles.deskSurface} aria-hidden="true"><span>CLAFLIN &amp; CO.</span></div>
        <DeskObjects />
        <aside className={styles.support} aria-label="Tennie’s direct line">
          <TennieCall tennie={tennie} />
          <details className={styles.aboutHetty}>
            <summary>About Tennie Claflin</summary>
            <div className={styles.popoverPanel}>
              <p>Tennie Claflin is an AI character inspired by the historical broker, not the person herself or a licensed human broker. She helps make a decision clear. She does not make it for you.</p>
              <ReelDoor deskId="tennie" />
            </div>
          </details>
        </aside>
        {viewed ? (
          <TennieRecordView record={viewed} onClose={tennie.dismissRecord} onRemove={tennie.removeRecord} />
        ) : (
        <RoomTicket
          view={ticketView}
          labelledBy="tennie-ticket-title"
          dataDeskOpen
          masthead={(
            <div className={styles.paperTop}>
              <span>ROBINHOOD STOCK TOKENS<small>CHAIN 4663</small></span>
              <span className={styles.paperNumber}>—</span>
            </div>
          )}
          title="Tennie’s desk."
          blank={{
            example: 'Buy 100 USDG of Tesla',
            srExample: 'For example: buy 100 USDG of Tesla.',
            onTry: () => applyTennieHearable(TENNIE_TRY_LINE),
          }}
          below={(
            <>
              <p className={styles.product}>
                Stock tokens issued by Robinhood Assets (Jersey) Limited. Paper estimates and
                records only — an estimate is never an order.
              </p>
              <details className={styles.productDetails}>
                <summary>What these tokens are and who may hold them</summary>
                <p>
                  ERC-20 debt securities carrying issuer eligibility terms — not for US persons.
                  This desk reads the tape and files paper records; nothing here determines
                  eligibility, and nothing moves onchain.
                </p>
              </details>

              <TickerTape
                marks={marks.result?.marks ?? []}
                failed={marks.failed}
                stale={marks.stale}
                asOf={marks.result?.asOf}
                disabled={tennie.state.stage === 'quoting'}
                onSelect={id => tennie.edit({ instrumentId: id as RobinhoodInstrumentId })}
              />
            </>
          )}
          footer={(
            <>
              {tennie.records.length > 0 && (
                <details className={styles.aboutHetty}>
                  <summary>Filed paper ({tennie.records.length})</summary>
                  <div className={styles.popoverPanel}>
                    <ul className={styles.ledgerLines}>
                      {tennie.records.map(record => (
                        <li key={record.id}>
                          <button type="button" onClick={() => tennie.openRecord(record.id)}>
                            <strong>{recordLine(record)}</strong>
                            <span>{new Date(record.createdAt).toLocaleDateString()}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </details>
              )}
              <p className={styles.paperFoot}>PAPER ONLY · ESTIMATES ARE NOT OFFERS · NOTHING SETTLES</p>
            </>
          )}
        >
            {tennieBlank && filing?.deskId === 'tennie' && (
              <LastFilingLine filing={filing} className={styles.returnFiling} onOpen={() => { countRetrieval('tennie', 'last_filing'); tennie.openRecord(filing.recordId); }} />
            )}
            {tennieBlank && (
              <>
                <RoomCommandBar label="Tell Tennie — the same desk answers" placeholder="e.g. price 100 USDG of Tesla" onSubmit={applyTennieHearable} />
                <BlotterHearables
                  lines={RING_EXAMPLES.tennie}
                  onSay={applyTennieHearable}
                  note={hearNote ? <p className={styles.callNote} role="status">{hearNote}</p> : null}
                />
              </>
            )}
            {!tennieBlank && tennie.state.stage === 'review' && slipQuote && quote ? (
              <WrittenSlip
                mode="review"
                draft={tennie.state.draft}
                vocab={TENNIE_VOCAB}
                instruments={slipInstruments}
                instrument={slipInstrument}
                quote={slipQuote}
                now={reviewNow}
                freshness={Math.max(0, Math.min(1, (quote.expiresAt - reviewNow) / 30000))}
                instrumentBlankLabel="Choose token"
                notice={tennie.state.notice ?? tennie.storageError}
                terms={<>Lighter book {quote.book.marketId} on Robinhood Chain · quoted {new Date(quote.quotedAt).toLocaleTimeString()}</>}
                actions={validity && (
                  <>
                    {validity.state === 'lapsed'
                      ? (
                        <button type="button" className={styles.primary} onClick={tennie.quote}>
                          Fresh estimate<span aria-hidden="true"> ↻</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={styles.primary}
                          disabled={validity.state !== 'open'}
                          onClick={() => { void import('@/lib/sounds').then(({ playStampThud }) => playStampThud()).catch(() => {}); tennie.file(); }}
                        >
                          File a paper record<span aria-hidden="true"> · {validity.secondsLeft}s</span>
                        </button>
                      )}
                    <div className={styles.slipActions}>
                      <button type="button" className={styles.secondary} onClick={tennie.revise}>Adjust the slip</button>
                      <button type="button" className={styles.secondary} onClick={tennie.cancel}>Discard</button>
                    </div>
                  </>
                )}
                onEdit={onSlipEdit}
                trailing={tennie.state.evidence && <TriplexEvidence evidence={tennie.state.evidence} />}
              >
                <EvidencePanel
                  titleId="tennie-book"
                  eyebrow="VENUE"
                  title="Lighter order book"
                  status="ready"
                  body={(
                    <>
                      <EvidenceRow label="Best" value={`${money(quote.book.bestBid)} / ${money(quote.book.bestAsk)} USDG`} source={`mid ${money(quote.book.midPrice)}${quote.book.spreadBps ? ` · ${quote.book.spreadBps} bps` : ''}`} />
                      <EvidenceRow label="Fill" value={quote.book.filledFully ? 'Covered by visible depth' : 'Partly — the book could not cover the whole size'} source={`${quote.book.levelsConsumed} ${quote.book.levelsConsumed === 1 ? 'level' : 'levels'} consumed`} />
                      {quote.shareEquivalent && <EvidenceRow label="Share equivalent" value={`${quote.shareEquivalent} ${instrument?.underlyingSymbol ?? 'underlying'}`} source="onchain multiplier" />}
                    </>
                  )}
                  about={<p>{quote.assumptions}</p>}
                />
                {showCrossDesk ? (
                  <p className={styles.crossDesk}>
                    <Link href="/?desk=jesse">Compare on Solana</Link>
                  </p>
                ) : null}
              </WrittenSlip>
            ) : !tennieBlank && tennie.state.stage === 'saved' && slipQuote ? (
              <WrittenSlip
                mode="receipt"
                draft={tennie.state.draft}
                vocab={TENNIE_VOCAB}
                instruments={slipInstruments}
                quote={slipQuote}
                instrument={slipInstrument}
                terms={<>Lighter venue on Robinhood Chain · a paper record, nothing moved onchain</>}
                filedAt={filedAt}
                receiptExtra={<>{tennie.state.evidence && <TriplexEvidence evidence={tennie.state.evidence} />}</>}
                actions={(
                  <button type="button" className={styles.primary} onClick={tennie.cancel}>New instruction</button>
                )}
              />
            ) : !tennieBlank && (
              <WrittenSlip
                mode="draft"
                draft={tennie.state.draft}
                vocab={TENNIE_VOCAB}
                instruments={slipInstruments}
                instrument={slipInstrument}
                instrumentBlankLabel="Choose token"
                notice={tennie.state.notice ?? tennie.storageError}
                pending={tennie.state.stage === 'quoting'}
                pendingLabel="Reading the book…"
                actions={complete ? (
                  <button
                    type="button"
                    className={styles.primary}
                    disabled={tennie.state.stage === 'quoting'}
                    onClick={tennie.quote}
                  >
                    {tennie.state.stage === 'quoting' ? 'Reading the book…' : 'Get an estimate'}<span aria-hidden="true">→</span>
                  </button>
                ) : null}
                onEdit={onSlipEdit}
              />
            )}
        </RoomTicket>
        )}
      </div>
    </DeskRoom>
  );
}
