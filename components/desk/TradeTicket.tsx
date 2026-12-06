'use client';

import Link from 'next/link';
import { memo, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { formatEther } from 'viem';
import { useReviewClock } from '@/lib/trading/useReviewClock';
import { DESK_INSTRUMENTS } from '@/lib/trading/catalog';
import { estimateUsable } from '@/lib/trading/workflow';
import { LIVE_ASSUMPTIONS, LIVE_EXECUTION_ENABLED, PAPER_ASSUMPTIONS } from '@/lib/trading/domain';
import type { TradeIntent, QuoteEstimate } from '@/lib/trading/domain';
import type { useTradingDesk } from '@/lib/trading/useTradingDesk';
import { useDeskAuth } from '@/components/auth/AuthProvider';
import { useDeskExecution } from '@/lib/trading/useDeskExecution';
import { COINBASE_VERIFICATIONS_URL, eligibilityLine, useEligibility } from '@/lib/trading/useEligibility';
import { attestationCopy, COINBASE_STOCKS_SCOPE, useEligibilityAttestation } from '@/lib/desk/eligibility';
import { BASE_CHAIN_ID, getBaseExplorerTxUrl } from '@/lib/base-chain';
import { formatRecordedTime, isUnfinishedWork } from '@/lib/trading/desk-documents';
import { focusLedgerTitle, liveEvidence, paperOutcomeCopy } from '@/lib/trading/outcomes';
import { shareRecord, shareText, shareUrl } from '@/lib/share';
import { HouseMark } from './HouseMark';
import { DeskTerm, EducationTopicTrigger } from './EducationTopic';
import { getEducationTopic } from '@/lib/education';
import { useDictation, type ParsedDictation } from '@/lib/dictation/useDictation';
import { createDictationProvenance, type DictationProvenance } from '@/lib/trading/dictation-provenance';
import { parseDictatedTradeIntent } from '@/lib/trading/dictation-parser';
import { dictationTicketLine } from '@/lib/trading/voice-tools';
import { BLANK_SLIP_TITLE, SLIP_ACTIONS } from '@/lib/desk/ui-copy';
import { WrittenSlip } from './WrittenSlip';
import { TryPaperDoor } from './TryPaperDoor';
import { ReceiptPortrait } from './ReceiptPortrait';
import { getHouseDesk } from '@/lib/house';
import { QuoteReview } from './QuoteReview';
import { RiskReceipt } from './RiskReceipt';
import { SignalCaption } from './SignalCaption';
import { HETTY_VOCAB, slipOneLine, slipSentence, slipValidity, draftComplete } from '@/lib/desk/written-slip';
import type { SlipProvenance } from '@/lib/desk/slip-provenance';
import type { SupersededSlip } from '@/lib/desk/superseded';
import styles from './WorkingDesk.module.css';

/** Honest quote status — the real elapsed wait. The venue does not expose
 *  granular steps to the client, so we show the actual time spent, not staged
 *  copy. Ticks at 5Hz — smooth enough for a seconds readout, cheap on the tree. */
function useQuoteElapsed(active: boolean): number {
  const [elapsed, setElapsed] = useState(0);
  /* The clock state is intentionally synchronized to wall time in an effect. */
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!active) return;
    const start = Date.now();
    setElapsed(0);
    const timer = setInterval(() => setElapsed((Date.now() - start) / 1000), 200);
    return () => clearInterval(timer);
  }, [active]);
  /* eslint-enable react-hooks/set-state-in-effect */
  return elapsed;
}

const AMOUNT_CHIPS = { buy: ['10', '25', '100'], sell: ['1', '5', '10'] } as const;

function ProductTerms({ instrument, live, onEducationDismiss }: { instrument: (typeof DESK_INSTRUMENTS)[number] | undefined; live: boolean; onEducationDismiss?: () => void }) {
  const bucketShop = getEducationTopic('the-bucket-shop');
  return <>
    <p>These are Coinbase-issued tokenized products on Base, not an order on a traditional stock exchange. Live execution is restricted to eligible users in permitted jurisdictions outside the US.</p>
    <p>
      A <DeskTerm term="certificate" topicId="the-certificate" onDismiss={onEducationDismiss} /> in the old sense named the holder of shares. This dossier is product information, not proof of ownership of the underlying company.
    </p>
    {live
      ? <p>You are executing for real on Base: the connected wallet pays pool fees, slippage and gas, and must hold the input tokens plus ETH.</p>
      : <p>Paper instruction: no funds move and no authorization is checked. Paper requests are capped at 10,000 USDC per buy or 1,000 tokens per sell; these caps are not a measure of safe liquidity.{bucketShop && <>{' '}<EducationTopicTrigger topic={bucketShop} label="How this differs from a bucket shop" onDismiss={onEducationDismiss} /></>}</p>}
    {instrument && <p>{instrument.name} · {instrument.decimals} decimal places<br /><code>{instrument.contractAddress}</code></p>}
  </>;
}

function Drawer({ className, trigger, title, testId, children }: {
  className?: string;
  trigger: React.ReactNode;
  title: string;
  testId: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  /* Open modally where supported; fall back to a non-modal open panel so
     older browsers still get the disclosure, without crashing on a missing
     showModal. Focus always lands on Close, and always returns to the
     trigger — including Escape and backdrop dismiss. */
  const openDrawer = () => {
    const panel = ref.current;
    if (!panel) return;
    try {
      if (typeof panel.showModal === 'function') panel.showModal();
      else panel.setAttribute('open', '');
    } catch {
      try { panel.setAttribute('open', ''); } catch { /* panel stays shut */ }
    }
    setOpen(true);
    queueMicrotask(() => closeRef.current?.focus());
  };
  const closeDrawer = () => {
    const panel = ref.current;
    if (!panel) return;
    try {
      if (panel.hasAttribute('open') && typeof panel.close !== 'function') panel.removeAttribute('open');
      else panel.close();
    } catch {
      try { panel.removeAttribute('open'); } catch { /* already shut */ }
    }
    setOpen(false);
    triggerRef.current?.focus();
  };
  const focusables = () => {
    if (!ref.current) return [] as HTMLElement[];
    return Array.from(ref.current.querySelectorAll<HTMLElement>(
      'button:not([disabled]), a[href]:not([aria-disabled="true"]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(el => el.tabIndex >= 0);
  };
  const trapFocus = (e: React.KeyboardEvent<HTMLDialogElement>) => {
    if (e.key !== 'Tab' || !ref.current) return;
    const elements = focusables();
    if (elements.length === 0) return;
    const current = document.activeElement as HTMLElement | null;
    const index = current ? elements.indexOf(current) : -1;
    if (index === -1) return;
    e.preventDefault();
    const next = e.shiftKey
      ? elements[(index - 1 + elements.length) % elements.length]
      : elements[(index + 1) % elements.length];
    next.focus();
  };
  return (
    <div className={className ? `${styles.drawer} ${className}` : styles.drawer} data-open={open ? 'true' : 'false'}>
      <button
        ref={triggerRef}
        type="button"
        className={styles.drawerToggle}
        aria-expanded={open}
        onClick={openDrawer}
      >
        {trigger}
      </button>
      <dialog
        ref={ref}
        className={styles.drawerPanel}
        aria-label={title}
        data-testid={testId}
        onClick={(e) => { if (e.target === ref.current) closeDrawer(); }}
        onClose={() => { setOpen(false); triggerRef.current?.focus(); }}
        onKeyDown={trapFocus}
      >
        <button
          ref={closeRef}
          type="button"
          className={styles.drawerClose}
          onClick={closeDrawer}
          aria-label={`Close ${title.toLowerCase()}`}
        >
          ×
        </button>
        {children}
      </dialog>
    </div>
  );
}

const SLIPPAGE_OPTIONS = [50, 100, 200] as const;

/** What an inline or form edit may touch — Hetty's draft stores '' for
    empty, so nulls here mean "cleared" and normalize down. */
type SlipEditPartial = {
  instrumentId?: string | null;
  side?: 'buy' | 'sell' | null;
  amount?: string | null;
  unit?: string | null;
};

function LiveExecution({ quote, execution, expired, expiringSoon, onApproved }: {
  quote: QuoteEstimate;
  execution: ReturnType<typeof useDeskExecution>;
  expired: boolean;
  expiringSoon: boolean;
  onApproved?: () => void;
}) {
  const auth = useDeskAuth();
  const eligibility = useEligibility();
  const attestation = useEligibilityAttestation(COINBASE_STOCKS_SCOPE);
  const { state, approve, execute, reset, needsApproval, insufficientBalance } = execution;
  const [slippageBps, setSlippageBps] = useState<number>(50);
  const [attestFailed, setAttestFailed] = useState(false);
  const busy = state.stage === 'checking' || state.stage === 'approving' || state.stage === 'swapping' || state.stage === 'confirming';

  /* Fail closed: only a wallet the onchain attestations mark eligible may
     move funds, and only after the client confirms the issuer's terms. An
     unreadable check, a missing attestation or a restricted country all keep
     the buttons cold — the client's own declaration cannot substitute for
     the issuer's verification signal. */
  const verified = eligibility.stage === 'done' && eligibility.eligible;
  const gateReady = attestation.attested && verified;
  const line = eligibilityLine(eligibility);

  if (!auth.enabled) {
    return <p className={styles.slipNotice} role="status">Live execution requires an account.</p>;
  }
  if (!auth.authenticated) {
    return <button type="button" className={styles.primary} onClick={auth.login}>Sign in to trade live</button>;
  }
  if (!auth.walletAddress) {
    return <button type="button" className={styles.primary} onClick={auth.linkWallet}>Link a wallet to trade live</button>;
  }

  if (state.stage === 'done') {
    const { outcome } = state;
    const hash = outcome.hash && outcome.hash !== '0x' ? outcome.hash : null;
    return (
      <div className={styles.liveBox} data-outcome={outcome.status}>
        <p className={styles.liveTitle}>LIVE EXECUTION · BASE<span>{liveEvidence(outcome.status).label}</span></p>
        <p className={styles.slipNotice} role="status">{outcome.message}</p>
        {hash && (
          <p className={styles.liveMeta}>
            Transaction <code>{hash.slice(0, 10)}…{hash.slice(-6)}</code> · <a href={getBaseExplorerTxUrl(hash)} target="_blank" rel="noreferrer">View on BaseScan</a>
            {outcome.feeEth && <> · Network fee ≈ {outcome.feeEth} ETH</>}
            {(outcome.amountInObserved || outcome.amountOutObserved) && (
              <> · Observed {outcome.amountInObserved ?? '—'} → {outcome.amountOutObserved ?? '—'}</>
            )}
          </p>
        )}
        <p className={styles.liveMeta}>Filed to your live journal — a historical transaction, not a wallet holding.</p>
        {outcome.status === 'failed' && (
          <button type="button" className={styles.secondary} onClick={reset}>Check the wallet and try again</button>
        )}
      </div>
    );
  }

  /* Approval is quote-independent (it grants the venue a spending allowance),
     so it stays available on a stale estimate — approval, then a fresh
     estimate, then the swap. Only the swap itself needs a live estimate. */
  const wrongChain = auth.walletChainId != null && auth.walletChainId !== BASE_CHAIN_ID;
  const showApproveStep = needsApproval || state.stage === 'approving';
  const approveDisabled = state.stage !== 'ready' || !needsApproval || insufficientBalance || wrongChain || !gateReady;
  const executeDisabled = busy || state.stage !== 'ready' || needsApproval || insufficientBalance || expired || expiringSoon || wrongChain || !gateReady;

  return (
    <div className={styles.liveBox} data-live="true">
      <p className={styles.liveTitle}>LIVE EXECUTION · BASE<span>real funds move from your wallet</span></p>
      {wrongChain && (
        <>
          <p className={styles.slipNotice} role="status">The wallet is not on Base — this desk trades on Base only.</p>
          <button type="button" className={styles.secondary} onClick={() => void auth.ensureBaseChain()}>Switch wallet to Base</button>
        </>
      )}
      <ol className={styles.readiness} aria-label="What this order needs">
        <li data-state={attestation.attested ? 'ok' : 'needed'}>
          <span>Eligible under the issuer’s terms</span>
          {!attestation.attested && (
            <span className={styles.readinessDetail}>
              {attestationCopy(COINBASE_STOCKS_SCOPE)}{' '}
              <a href={COINBASE_STOCKS_SCOPE.issuerTermsUrl} target="_blank" rel="noreferrer">Product guide</a>
              <button type="button" className={styles.secondary} onClick={() => { if (!attestation.confirm()) setAttestFailed(true); }}>
                I confirm I’m eligible
              </button>
              {attestFailed && <span role="status">Browser storage refused the confirmation — enable site storage to continue.</span>}
            </span>
          )}
        </li>
        <li data-state={line.marker}>
          <span>Wallet verified for these instruments</span>
          <span className={styles.readinessDetail}>
            {line.detail}{' '}
            {line.action === 'verify' && (
              <a href={COINBASE_VERIFICATIONS_URL} target="_blank" rel="noreferrer">Verify with Coinbase</a>
            )}
            {line.action === 'retry' && (
              <button type="button" className={styles.secondary} onClick={eligibility.retry}>Check again</button>
            )}
          </span>
        </li>
      </ol>
      {!gateReady && (
        <p className={styles.slipNotice} role="status">
          {eligibility.stage === 'checking'
            ? 'Reading the wallet’s verification — the buttons unlock when the check above passes.'
            : 'Finish the checks above — a verified wallet and your confirmation under the issuer’s terms — before real funds can move.'}
        </p>
      )}
      <div className={styles.liveRow}>
        <span className={styles.liveRowLabel}>Slippage tolerance</span>
        <div className={styles.amountChips} role="group" aria-label="Slippage tolerance">
          {SLIPPAGE_OPTIONS.map(bps => (
            <button
              key={bps}
              type="button"
              className={styles.amountChip}
              data-active={slippageBps === bps ? 'true' : 'false'}
              disabled={busy}
              aria-label={`Set slippage tolerance to ${bps / 100} percent`}
              onClick={() => setSlippageBps(bps)}
            >
              {bps / 100}%
            </button>
          ))}
        </div>
      </div>
      <p className={styles.liveMeta}>
        {state.stage === 'ready' && state.gasCostWei !== null
          ? `Network gas ≈ ${formatEther(state.gasCostWei)} ETH on Base.`
          : state.stage === 'ready' && !needsApproval
            ? 'Gas estimate unavailable — Base network fees apply, typically a few cents.'
            : 'The gas estimate appears once approval is in place.'}
      </p>
      {state.stage === 'idle' && <p className={styles.slipNotice} role="status">Wallet status unavailable. Check your connection, then refresh the estimate.</p>}
      {insufficientBalance && (
        <p className={styles.slipNotice} role="status">
          The connected wallet does not hold enough {quote.inputSymbol} for this instruction.{' '}
          {quote.inputSymbol === 'USDC' && (
            <a
              href={`https://global.transak.com/?cryptoCurrencyCode=USDC&network=base&walletAddress=${auth.walletAddress}&disableWalletAddressForm=true`}
              target="_blank"
              rel="noreferrer"
            >Get USDC on Base · Transak</a>
          )}
        </p>
      )}
      {showApproveStep ? (
        <>
          <button
            type="button"
            className={styles.primary}
            disabled={approveDisabled}
            onClick={() => { void approve().then(ok => { if (ok) onApproved?.(); }); }}
          >
            {state.stage === 'approving' ? 'Approving — confirm in your wallet…' : `Approve ${quote.inputSymbol} spending`}
            <span aria-hidden="true">1/2</span>
          </button>
          <p className={styles.slipNotice} role="status">Step 1 of 2. This lets the venue spend exactly this amount; the swap itself is a separate signature.</p>
        </>
      ) : (
        <>
          <button
            type="button"
            className={styles.primary}
            disabled={executeDisabled}
            onClick={() => { void execute(slippageBps); }}
          >
            {state.stage === 'swapping' ? 'Executing — confirm in your wallet…' : state.stage === 'confirming' ? 'Submitted — waiting for Base…' : 'Execute on Base'}
            <span aria-hidden="true">2/2</span>
          </button>
          <p className={styles.slipNotice} role="status">
            {state.stage === 'checking'
              ? 'Step 2 of 2. Reading the wallet…'
              : expired || expiringSoon
                ? 'Step 2 of 2. Refresh the estimate for fresh terms before executing.'
                : 'Step 2 of 2. One signature; the quoted minimum protects the fill.'}
          </p>
        </>
      )}
    </div>
  );
}

/**
 * The ticket: the caller's own surface. A `spokenLine` — the caller's words
 * captured live from the direct line — is captioned on the blotter so the
 * instruction exists in writing too, not only in the room's air. When the
 * line is live, `applied` carries what the voice actually resolved onto the
 * ticket: heard, said, and applied stay distinct.
 */
export const TradeTicket = memo(function TradeTicket({
  desk,
  liveMode,
  onLiveModeChange,
  spokenLine,
  hettyLine,
  live,
  applied,
  educationHandoff,
  onLiveJournalChange,
  carriedNote,
  blankSlip = false,
  roomView = false,
  provenance = {},
  superseded = [],
  entryWords = null,
  onHandEdit,
  onSlipEdit,
  onDictated,
  brokerTake = null,
  onTryPaper,
}: {
  desk: ReturnType<typeof useTradingDesk>;
  liveMode: boolean;
  onLiveModeChange: (live: boolean) => void;
  spokenLine?: string | null;
  entryWords?: string | null;
  hettyLine?: string | null;
  live?: boolean;
  applied?: string | null;
  educationHandoff?: boolean;
  onLiveJournalChange?: () => void;
  carriedNote?: string | null;
  /** Room first paint: blank blotter until the line puts work on it. */
  blankSlip?: boolean;
  /** The blank slip's one-tap door — prices the ghost example; absent in
      Compact, which never renders a blank slip. */
  onTryPaper?: () => void;
  /** Room: the written sentence leads; Compact keeps the HettyDraftForm. */
  roomView?: boolean;
  /** Where each written value came from — said, kept, assumed, the line, hand, foyer. */
  provenance?: SlipProvenance;
  superseded?: SupersededSlip[];
  /** Plain hand edits (Compact form, ticker) — edit plus hand provenance. */
  onHandEdit?: (partial: SlipEditPartial, field: 'instrument' | 'side' | 'amount' | 'units') => void;
  /** Inline edits on the written slip — re-prices a complete instruction. */
  onSlipEdit?: (partial: SlipEditPartial, field: 'instrument' | 'side' | 'amount' | 'units') => void;
  /** Dictation resolved — the surface records said/kept/inferred marks. */
  onDictated?: (parsed: ParsedDictation, transcript: string, priorDraft: TradeIntent) => void;
  /** Hetty's take, shown once on a fresh filing. */
  brokerTake?: string | null;
}) {
  const auth = useDeskAuth();
  const { state, records, historyReady, error, sideRequired, edit, requestQuote, save, cancel, watched, watch, unwatch, viewedRecordId, dismissRecord, foreground } = desk;
  const openedRecord = viewedRecordId ? records.find(record => record.id === viewedRecordId) : undefined;
  const filedRecord = openedRecord ?? (state.stage === 'saved' && state.quote
    ? records.find(record => record.id === state.quote!.id)
    : undefined);
  const missing = foreground.kind === 'missing';
  const quote = openedRecord?.quote ?? (foreground.kind === 'archive' || missing ? undefined : state.quote);
  const instrument = DESK_INSTRUMENTS.find(s => s.id === (quote?.intent.instrumentId ?? foreground.instrumentId ?? undefined));
  /* The paper/live boundary is desk-level state (WorkingDesk owns it, the
     banner and Hetty read it) so the slip can stamp the outcome the way a
     paper receipt is stamped — a fill is furniture, not a toast. */
  const liveQuote = LIVE_EXECUTION_ENABLED && liveMode && foreground.kind !== 'receipt' && foreground.kind !== 'archive' && !missing && quote ? quote : null;
  const execution = useDeskExecution(liveQuote, desk.deskId, onLiveJournalChange);
  const liveOutcome = execution.state.stage === 'done' ? execution.state.outcome : null;
  const liveStamp = liveOutcome && liveOutcome.status !== 'failed'
    ? liveOutcome.status === 'filled' ? 'FILLED' : liveOutcome.status === 'submitted' ? 'SUBMITTED' : 'UNCONFIRMED'
    : null;
  const review = useRef<HTMLHeadingElement | null>(null);
  const previousFocus = useRef(`${state.stage}:${viewedRecordId ?? ''}:${foreground.kind}`);
  const recorded = foreground.kind === 'receipt' || foreground.kind === 'archive';
  const browsing = foreground.kind === 'archive' || missing;
  const pending = foreground.kind === 'pending';
  const now = useReviewClock(state.stage === 'review' && !openedRecord && !missing);
  const quoteElapsed = useQuoteElapsed(pending);
  const [shareFeedback, setShareFeedback] = useState<{ quoteId: string; text: string } | null>(null);
  const shareNote = shareFeedback?.quoteId === quote?.id ? shareFeedback?.text : null;
  const expired = quote ? !estimateUsable(quote, now) : false;
  const secondsLeft = quote && !recorded ? Math.max(0, Math.ceil((quote.expiresAt - now) / 1000)) : null;
  /* The last seconds are not for deciding: freeze recording so a click
     cannot race expiry. Five seconds of quiet beats an ambiguous file. */
  const expiringSoon = !recorded && !expired && secondsLeft !== null && secondsLeft <= 5;
  /* Typing while the line is live: Hetty holds, the ticket listens to keys. */
  const [typing, setTyping] = useState(false);
  /* Touch dictates by press-and-hold (the phone-native pattern); the mouse
     keeps tap-to-toggle. holdReleaseRef swallows the synthetic click that
     follows a touch release on some browsers. */
  const [holdMode, setHoldMode] = useState(false);
  const holdReleaseRef = useRef(0);
  /* While the line is live, a changed control pulses once — the caller sees
     Hetty's words land on the paper, not just hears them in the room. */
  const [flash, setFlash] = useState<'instrument' | 'side' | 'amount' | null>(null);
  /* After closing a house explanation during review, remind that reading is not a refresh. */
  const [termsReminder, setTermsReminder] = useState(false);
  const [dictationProvenance, setDictationProvenance] = useState<DictationProvenance | null>(null);
  const [dictationReadback, setDictationReadback] = useState<string | null>(null);
  const remindAfterEducation = () => {
    if (state.stage === 'review') setTermsReminder(true);
  };
  const { state: dictState, isRecording, isTranscribing, startRecording, stopRecording } = useDictation({
    onIntentParsed: (_parsedIntent, cleanTranscript, parsed) => {
      const priorDraft = state.draft;
      // Dictation never inherits a stale amount: if the parser heard no
      // amount, the amount box is cleared so a previous figure can never be
      // announced back as if the caller said it.
      const current = sideRequired
        ? { instrumentId: state.draft.instrumentId } as Partial<TradeIntent>
        : state.draft;
      const reparsed = parseDictatedTradeIntent(cleanTranscript, current);
      if (reparsed.issue) {
        setDictationReadback(reparsed.issue);
        return;
      }
      const resolved = reparsed.intent;
      const nextSide = resolved.side ?? null;
      const nextAmount = resolved.amount ?? '';
      const nextUnit = resolved.unit ?? (nextSide === 'sell' ? 'token' : 'USDC');
      const nextInstrumentId = resolved.instrumentId ?? null;
      const symbol = DESK_INSTRUMENTS.find(i => i.id === nextInstrumentId)?.symbol ?? 'Stock';

      const applied = desk.applyInstruction({
        ...(nextInstrumentId ? { instrumentId: nextInstrumentId } : {}),
        ...(nextSide ? { side: nextSide } : {}),
        amount: nextAmount,
      });
      if (!applied) return;

      onDictated?.({ ...parsed, intent: reparsed.intent, spans: reparsed.spans ?? parsed.spans }, cleanTranscript, priorDraft);
      if (nextInstrumentId) {
        const prov = createDictationProvenance(cleanTranscript, symbol, nextSide ?? 'unspecified', nextAmount || '—');
        setDictationProvenance(prov);
      }
      if (nextSide) {
        setDictationReadback(dictationTicketLine(nextSide, nextAmount, nextUnit, symbol));
      } else {
        setDictationReadback(null);
      }
      if (nextInstrumentId && !nextAmount) {
        // Put the cursor where the missing piece goes.
        setTimeout(() => document.getElementById('amount')?.focus({ preventScroll: true }), 50);
      }
    },
  });
  const prevDraftRef = useRef(state.draft);
  /* The flash flag is intentionally synchronized to draft changes in an effect. */
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const prev = prevDraftRef.current;
    prevDraftRef.current = state.draft;
    if (!live) return;
    const changed = state.draft.instrumentId !== prev.instrumentId ? 'instrument'
      : state.draft.side !== prev.side ? 'side'
      : state.draft.amount !== prev.amount ? 'amount'
      : null;
    if (!changed) return;
    setFlash(changed);
    const timer = setTimeout(() => setFlash(null), 1200);
    return () => clearTimeout(timer);
  }, [live, state.draft]);
  useEffect(() => {
    setTermsReminder(false);
  }, [quote?.id, state.stage]);
  /* eslint-enable react-hooks/set-state-in-effect */
  /* Freshness of the review window, 1 → just quoted, 0 → expired. Drives the
     draining brass rule at the top of the slip. Hidden once recorded. */
  const reviewFresh = quote ? Math.max(0, Math.min(1, (quote.expiresAt - now) / 30000)) : 1;
  /* One validity rule for both desks — filing is only open in the window. */
  const validity = quote && !recorded ? slipValidity(quote.expiresAt, now) : null;
  useEffect(() => {
    const focusKey = `${state.stage}:${viewedRecordId ?? ''}:${foreground.kind}`;
    if (previousFocus.current === focusKey) return;
    previousFocus.current = focusKey;
    const target = openedRecord || missing || state.stage === 'review' || state.stage === 'saved' || state.stage === 'quoting'
      ? review.current
      : document.getElementById('amount');
    target?.focus({ preventScroll: true });
  }, [foreground.kind, missing, openedRecord, state.stage, viewedRecordId]);
  const date = (ms: number) => new Date(ms).toLocaleString();
  const slipActive = Boolean(quote) && (state.stage === 'review' || recorded);
  const view = missing ? 'missing' : openedRecord || recorded ? 'receipt' : pending ? 'pending' : slipActive ? 'review' : 'draft';
  const paperNumber = recorded ? 'REC' : view === 'draft' ? '01' : 'SLIP';
  const paperSub = missing ? 'PAPER RECORD / UNAVAILABLE' : recorded ? 'PAPER RECORD' : view === 'draft' ? (roomView ? (liveMode ? 'LIVE' : 'PAPER') : liveMode ? 'BASE DESK / LIVE INSTRUCTION' : 'BASE DESK / PAPER INSTRUCTION') : 'BASE DESK / QUOTATION';
  const filed = recorded ? paperOutcomeCopy({
    sentence: quote ? slipOneLine(quote, HETTY_VOCAB) : null,
    place: auth.authenticated ? 'hetty-account' : 'hetty-browser',
  }) : null;
  const tapeTopic = getEducationTopic('the-tape');
  const message = error || (view === 'draft' || view === 'pending' || view === 'review' ? state.message : null);
  const backLabel = isUnfinishedWork(state) ? 'Back to your instruction' : 'Back to the ticket';
  /* The ticket speaks in the desk's own grammar: the title moves with the
     conversation, so the paper always says what the room is doing. */
  const title = missing
    ? 'That record is no longer here.'
    : recorded
      ? filed!.heading
      : pending
        ? 'Hetty is pricing it.'
        : slipActive
          ? liveMode
            ? 'Review your instruction. Nothing moves until you sign.'
            : 'Review this paper estimate.'
          : live
            ? 'Hetty has it. Keep talking.'
            : liveMode
              ? 'Say it. I’ll write it.'
              : 'Say it. I’ll write it.';

  const share = () => {
    if (!instrument || !quote) return;
    void shareRecord(shareText(quote.intent, quote), shareUrl(quote.intent, instrument.symbol)).then(result => {
      setShareFeedback({ quoteId: quote.id, text: result === 'failed' ? 'Could not share. Please try again.' : result === 'copied' ? 'Link copied.' : 'Shared.' });
    });
  };

  const showBlank = blankSlip && view === 'draft';

  /* Hand edits through the Compact form mark only the touched field. */
  const formEdit = (draft: TradeIntent, field?: 'instrument' | 'side' | 'amount' | 'units') => {
    if (field && onHandEdit) onHandEdit(draft, field);
    else edit(draft);
  };

  const slipInstruments = DESK_INSTRUMENTS.filter(s => s.quoteSupported);

  /* The estimate's fine print — same drawer in review and on the receipt. */
  const quoteDrawer = quote ? (
    <Drawer
      className={styles.quoteDetails}
      trigger="Quote &amp; product details"
      title="Quote and product details"
      testId="quote-details-panel"
    >
      <p>Estimate as of {date(quote.blockTimestamp * 1000)}. {recorded ? 'This record preserves the estimate you reviewed.' : `Review expires ${date(quote.expiresAt)}.`}</p>
      <p>{liveMode
        ? 'This live estimate includes pool swap fees. Slippage, gas and wallet authorization apply when you execute — funds move from the connected wallet on Base.'
        : 'This paper trade uses the quoted output, including pool swap fees. No additional slippage, gas or Claflin charges are applied. The estimate is not reserved; no real order will be placed.'}</p>
      <p>Underlying-share equivalent: {quote.shareEquivalent}. Token quantities are adjusted using the current corporate-action multiplier; a token does not permanently equal one share.</p>
      <p>Chainlink reference valuation: {quote.reference.priceUsdPerToken ? `$${quote.reference.priceUsdPerToken} per token` : 'unavailable'} · {quote.reference.status}. {tapeTopic && <EducationTopicTrigger topic={tapeTopic} label="Tape vs estimate" onDismiss={remindAfterEducation} />}</p>
      {quote.reference.updatedAt && <p>Reference updated: {date(quote.reference.updatedAt * 1000)}</p>}
      <p>This is a token valuation, not an underlying-stock quote or current offer. Market session and oracle pause status are unverified. Older observations may reflect off-hours or a pause.</p>
      <p>{liveMode ? LIVE_ASSUMPTIONS : PAPER_ASSUMPTIONS}</p>
      <p>Base block {quote.blockNumber}<br />Token: <code>{quote.instrumentAddress}</code><br />Pool: <code>{quote.poolAddress}</code></p>
      <ProductTerms instrument={instrument} live={liveMode} onEducationDismiss={remindAfterEducation} />
    </Drawer>
  ) : null;

  /* The pending slip's first line is the written sentence — not a form row. */
  const pendingSentence = slipSentence(state.draft, instrument ?? null, null, HETTY_VOCAB);
  const pendingLine = [
    pendingSentence.sideWord,
    pendingSentence.sideWord ? 'for your account' : null,
    [pendingSentence.amount, pendingSentence.amountUnit].filter(Boolean).join(' ') || null,
    pendingSentence.sideWord || pendingSentence.amount ? 'of' : null,
    pendingSentence.instrumentLabel,
  ].filter(Boolean).join(' ');
  const dictationControl = (
    <DictationControl
      isRecording={isRecording}
      isTranscribing={isTranscribing}
      holdMode={holdMode}
      setHoldMode={setHoldMode}
      holdReleaseRef={holdReleaseRef}
      startRecording={startRecording}
      stopRecording={stopRecording}
      dictState={dictState}
      provenance={dictationProvenance}
    />
  );

  return <section
    id="instruction"
    className={`${styles.ticket}${slipActive ? ` ${styles.quotationSlip}` : ''}${recorded ? ` ${styles.ticketRecorded}` : ''}${showBlank ? ` ${styles.blankSlip}` : ''}`}
    aria-labelledby="instruction-title"
    data-ticket-view={showBlank ? 'blank' : view}
    data-foreground={foreground.kind}
    data-slip={slipActive ? 'true' : 'false'}
    data-acknowledged={recorded ? 'true' : 'false'}
  >
    {recorded && <span className={styles.stamp} aria-hidden="true"><span>RECORDED</span><small>{filed?.stamp ?? 'PAPER · FILED'}</small></span>}
    {liveStamp && <span className={`${styles.stamp} ${styles.stampLive}`} aria-hidden="true"><span>{liveStamp}</span><small>LIVE · BASE</small></span>}
    <div className={styles.paperTop}>
      <HouseMark small />
      <span>CLAFLIN &amp; CO.<small>{paperSub}</small></span>
      <span className={styles.paperNumber}>{paperNumber}</span>
    </div>
    {view === 'draft' && carriedNote && <p className={styles.carriedNote}>{carriedNote}</p>}
    <h1 id="instruction-title" ref={review} tabIndex={-1}>{showBlank ? BLANK_SLIP_TITLE.hetty : title}</h1>
    {liveOutcome && <p className={styles.quoteBoundary} role="status">{liveEvidence(liveOutcome.status).label}</p>}      {showBlank && (
        <p className={styles.slipGhost}>
          <span aria-hidden="true">Buy $25 of Apple<i className={styles.slipCaret} /></span>
          <span className={styles.srOnly}>For example: buy $25 of Apple.</span>
        </p>
      )}
      {showBlank && onTryPaper && <TryPaperDoor onTry={onTryPaper} />}
    {/* The dictation rail: the ticket's voice, always at the head of the
        paper. It shows the last words the desk heard — or invites the first. */}
    {view === 'draft' && !showBlank && !roomView && (
      <p className={styles.dictationRail} data-active={isRecording ? 'true' : 'false'} role="status" aria-live="polite">
        {isRecording
          ? 'Listening… release when you’re done.'
          : spokenLine
            ? <>You said: <em>{spokenLine}</em></>
            : entryWords
              ? <>Your instruction: <em>{entryWords}</em></>
              : dictationReadback
                ? <>On the ticket: <em>{dictationReadback}</em></>
                : 'Speak your instruction — “buy $25 of Apple” — or type below.'}
      </p>
    )}
    {/* Room draft shows the caller's words verbatim on the slip itself; the
        rail only reports listening state there. */}
    {view === 'draft' && roomView && isRecording && (
      <p className={styles.dictationRail} data-active="true" role="status" aria-live="polite">
        Listening… release when you’re done.
      </p>
    )}
    {live && hettyLine && <p className={styles.spokenLine} data-voice="hetty" role="status" aria-live="polite">Hetty: <em>{hettyLine}</em></p>}
    {!live && dictationReadback && view !== 'draft' && <p className={styles.spokenLine} role="status" aria-live="polite">On the ticket: <em>{dictationReadback}</em></p>}
    {live && applied && <p className={styles.spokenLine} data-voice="hetty" role="status" aria-live="polite">On the ticket: <em>{applied.replace(/^On the ticket:\s*/, '')}</em></p>}
    {live && typing && view === 'draft' && <p className={styles.slipNotice} role="status">Typing — Hetty holds the line.</p>}
    {message && <p role={error || state.stage === 'draft' ? 'alert' : 'status'} className={styles.notice}>{message}</p>}
    {browsing && (
      <div className={styles.slipActions}>
        <button type="button" className={styles.secondary} onClick={dismissRecord}>{backLabel}</button>
      </div>
    )}
    <div key={view} className={styles.ticketSurface}>
      {missing ? <div className={styles.pendingSlip}>
        <p className={styles.quoteBoundary} role="status">This paper record is no longer in this browser.<span>It may have been deleted in another tab, or storage could not be read. Nothing else on this desk was changed.</span></p>
      </div> : showBlank ? null : view === 'draft' ? (roomView ? <>
        {/* Room draft: the written sentence leads — the same slip grammar as
            Jesse's, in Hetty's own vocabulary. */}
        <WrittenSlip
          mode={showBlank ? 'blank' : 'draft'}
          draft={sideRequired ? { ...state.draft, side: null } : state.draft}
          vocab={HETTY_VOCAB}
          instruments={slipInstruments}
          instrument={instrument ?? null}
          spokenLine={spokenLine ?? entryWords ?? null}
          provenance={provenance}
          superseded={superseded}
          instrumentBlankLabel="Choose stock"
          actions={draftComplete(state.draft) && !sideRequired ? (
            <button type="button" className={styles.primary} onClick={() => { void requestQuote(); }}>{SLIP_ACTIONS.price}<span aria-hidden="true">→</span></button>
          ) : null}
          onEdit={onSlipEdit}
        />
        {dictationControl}
      </> : (
        <HettyDraftForm
          state={state}
          instrument={instrument}
          flash={flash}
          edit={formEdit}
          requestQuote={requestQuote}
          isRecording={isRecording}
          isTranscribing={isTranscribing}
          holdMode={holdMode}
          setHoldMode={setHoldMode}
          holdReleaseRef={holdReleaseRef}
          startRecording={startRecording}
          stopRecording={stopRecording}
          dictState={dictState}
          provenance={dictationProvenance}
          setTyping={setTyping}
          liveMode={liveMode}
          sideRequired={sideRequired}
          remindAfterEducation={remindAfterEducation}
        />
      )) : pending ? <div className={styles.pendingSlip}>
        <p className={styles.slipSentence}>{pendingLine}</p>
        <div className={styles.pendingRule} aria-hidden="true"><i /></div>
        <p role="status" className={styles.pendingStatus}>Requesting a venue estimate…</p>
        <p className={styles.quoteMeta}><span>Aerodrome · Base</span><span aria-live="off">{quoteElapsed.toFixed(1)}s elapsed</span></p>
        <p className={styles.quoteBoundary}>Nothing to approve yet. No funds move.</p>
        <button className={styles.secondary} type="button" onClick={cancel}>Cancel instruction</button>
      </div> : quote && recorded ? (
        <ReceiptPortrait desk={getHouseDesk('hetty')!} filedAt={filedRecord?.createdAt ?? null}>
        <WrittenSlip
          mode="receipt"
          draft={state.draft}
          vocab={HETTY_VOCAB}
          instruments={slipInstruments}
          quote={quote}
          instrument={instrument ?? null}
          terms={<>
            Aerodrome · Base{instrument ? ` · ${instrument.name} · Coinbase-issued token` : ''} · quoted {new Date(quote.quotedAt).toLocaleTimeString()}
            {filedRecord && <> · Recorded {formatRecordedTime(filedRecord.createdAt)}</>}
          </>}
          filedAt={filedRecord?.createdAt ?? null}
          receiptExtra={<>
            {foreground.kind === 'receipt' && <SignalCaption captionKey="stampThud" />}
            <p className={styles.quoteBoundary} role="status">{filed!.acknowledgement}<span>{filed!.place} {filed!.boundary}</span></p>
            {foreground.kind === 'receipt' && brokerTake && <p className={styles.receiptTake}>{brokerTake}</p>}
            {quoteDrawer}
          </>}
          actions={<>
            {foreground.kind === 'receipt' && (
              <button type="button" className={styles.secondary} onClick={focusLedgerTitle}>Read it in your record</button>
            )}
            {!browsing && (
              <button type="button" className={styles.secondary} onClick={() => edit({ instrumentId: '', side: 'buy', amount: '', unit: 'USDC' })}>Start another instruction</button>
            )}
            <details className={styles.receiptTools}>
              <summary>Keep or share</summary>
              <div>
                <button type="button" className={styles.secondary} onClick={share}>Share this paper trade</button>
                {instrument && <button type="button" className={styles.secondary} onClick={() => watched.includes(instrument.id) ? unwatch(instrument.id) : watch(instrument.id)}>{watched.includes(instrument.id) ? 'Stop watching' : 'Watch'} {instrument.symbol}</button>}
                {!browsing && <button type="button" className={styles.secondary} onClick={() => edit(quote.intent)}>Re-quote {instrument?.symbol ?? 'this mark'}</button>}
                {shareNote && <p role="status" className={styles.shareFeedback}>{shareNote}</p>}
              </div>
            </details>
          </>}
        />
        </ReceiptPortrait>
      ) : quote ? (
        <WrittenSlip
          mode="review"
          draft={state.draft}
          vocab={HETTY_VOCAB}
          instruments={slipInstruments}
          quote={quote}
          instrument={instrument ?? null}
          spokenLine={spokenLine ?? entryWords ?? null}
          provenance={provenance}
          superseded={superseded}
          now={now}
          freshness={reviewFresh}
          instrumentBlankLabel="Choose stock"
          terms={<>Aerodrome · Base{instrument ? ` · ${instrument.name} · Coinbase-issued token` : ''} · quoted {new Date(quote.quotedAt).toLocaleTimeString()}</>}
          actions={validity && <>
            {validity.state === 'lapsed'
              ? <button type="button" className={styles.primary} onClick={() => void requestQuote()}>{SLIP_ACTIONS.fresh}<span aria-hidden="true">↻</span></button>
              : <>
                  <button
                    type="button"
                    className={styles.primary}
                    disabled={!historyReady || validity.state !== 'open'}
                    onClick={() => {
                      save();
                      /* The paper record exists now — land the stamp's thud with its slam. */
                      void import('@/lib/sounds').then(({ playStampThud }) => playStampThud()).catch(() => {});
                    }}
                  >{SLIP_ACTIONS.file}<span aria-hidden="true">→</span></button>
                  <button type="button" className={styles.secondary} onClick={() => void requestQuote()}>{SLIP_ACTIONS.fresh}<span aria-hidden="true">↻</span></button>
                </>}
            <div className={styles.slipActions}>
              {expired
                ? <button type="button" className={styles.secondary} onClick={() => { edit(state.draft); document.getElementById('amount')?.focus({ preventScroll: true }); }}>Adjust amount</button>
                : <button type="button" className={styles.secondary} onClick={() => edit(state.draft)}>Edit instruction</button>}
              <button type="button" className={styles.secondary} onClick={cancel}>Cancel instruction</button>
            </div>
          </>}
          onEdit={onSlipEdit}
        >
          <QuoteReview
            quote={quote}
            issuer={instrument ? 'Coinbase' : null}
            productName={instrument?.name ?? null}
            fees="Pool swap fees included; separate fee amount not itemized."
            slippage={liveMode
              ? 'Network fees apply; see the live proposal'
              : 'Not applied to paper records'}
          />
          <RiskReceipt
            quote={quote}
            mode={liveMode ? 'live' : 'paper'}
            reviewState={validity?.state === 'lapsed' ? 'lapsed' : 'under-review'}
            validitySeconds={validity?.secondsLeft ?? null}
            venue={`Aerodrome · Base · chain ${quote.chainId}`}
            rail={quote.poolAddress}
            blockRef={`block ${quote.blockNumber}`}
            evidence={[
              quote.reference.status === 'observed' && quote.reference.priceUsdPerToken
                ? { label: `Reference · ${quote.reference.source}`, value: `$${quote.reference.priceUsdPerToken} per token` }
                : { label: 'Reference', value: quote.reference.status },
              { label: 'Pool fee', value: 'included in quote' },
            ]}
          />
          <SignalCaption captionKey="fuseDrain" />
          {liveMode ? (
            <p className={styles.quoteBoundary} data-live="true">Live execution enabled.<span>This is a real onchain swap. Funds will move from the connected wallet. Pool fees, gas and <DeskTerm term="slippage" topicId="the-travelling-instruction" onDismiss={remindAfterEducation} /> apply.</span></p>
          ) : (
            <p className={styles.quoteBoundary}>Paper only. No funds move.<span>Pool fees included; gas and additional <DeskTerm term="slippage" topicId="the-travelling-instruction" onDismiss={remindAfterEducation} /> excluded.</span></p>
          )}
          {termsReminder && !expired && <p role="status" className={styles.slipNotice}>Explanation closed. Reading does not refresh terms — use {SLIP_ACTIONS.fresh} if the window is short or unclear.</p>}
          {educationHandoff && <p role="status" className={styles.slipNotice}>Back from practice. This instruction was not changed. Refresh an estimate before deciding.</p>}
          {!historyReady && <p role="status" className={styles.slipNotice}>Browser storage is unavailable. Resolve it before recording.</p>}
          {quoteDrawer}
          <p className={styles.crossDesk}>
            Want this name as a new instrument? <Link href="/?desk=halley">Bring Halley a launch →</Link>
          </p>
          <div className={styles.slipDecision}>
            {LIVE_EXECUTION_ENABLED && !expired && (
              <div className={styles.liveBox}>
                <label className={styles.liveRowLabel}>
                  <input type="checkbox" checked={liveMode} onChange={() => onLiveModeChange(!liveMode)} aria-label="Review live trade on Base" />
                  Review live trade
                </label>
                <p className={styles.liveMeta}>{liveMode ? 'Real tokens and USDC will move when you execute.' : 'Paper estimate only — no funds move.'}</p>
              </div>
            )}
            <p className={styles.slipConsent}>{liveMode ? 'Executing moves real funds on Base. Recording saves a simulation, visible to anyone using this browser profile.' : 'Recording saves a simulation, visible to anyone using this browser profile.'}</p>
            {liveMode && quote && <LiveExecution quote={quote} execution={execution} expired={expired} expiringSoon={expiringSoon} onApproved={() => void requestQuote()} />}
            {!expired && !expiringSoon && <p className={styles.slipNotice}>Editing clears this estimate.</p>}
          </div>
        </WrittenSlip>
      ) : null}
    </div>
  </section>;
});

function HettyDraftForm({
  state,
  instrument,
  flash,
  edit,
  requestQuote,
  isRecording,
  isTranscribing,
  holdMode,
  setHoldMode,
  holdReleaseRef,
  startRecording,
  stopRecording,
  dictState,
  provenance,
  setTyping,
  liveMode,
  sideRequired = false,
  remindAfterEducation,
}: {
  state: ReturnType<typeof useTradingDesk>['state'];
  instrument: (typeof DESK_INSTRUMENTS)[number] | undefined;
  flash: 'instrument' | 'side' | 'amount' | null;
  edit: (draft: TradeIntent, field?: 'instrument' | 'side' | 'amount' | 'units') => void;
  requestQuote: ReturnType<typeof useTradingDesk>['requestQuote'];
  isRecording: boolean;
  isTranscribing: boolean;
  holdMode: boolean;
  setHoldMode: (next: boolean) => void;
  holdReleaseRef: MutableRefObject<number>;
  startRecording: () => void | Promise<void>;
  stopRecording: () => void | Promise<void>;
  dictState: { status: string; error?: string | null; transcript?: string | null };
  provenance: DictationProvenance | null;
  setTyping: (next: boolean) => void;
  liveMode: boolean;
  sideRequired?: boolean;
  remindAfterEducation: () => void;
}) {
  return (
    <>
      <form onSubmit={e => { e.preventDefault(); if (!sideRequired) void requestQuote(); }}>
        <fieldset id="stock" className={styles.plaques} tabIndex={-1}>
          <legend>Stock</legend>
          {DESK_INSTRUMENTS.filter(stock => stock.quoteSupported).map(stock => (
            <label key={stock.id} className={styles.plaque} data-flash={flash === 'instrument' && state.draft.instrumentId === stock.id ? 'true' : undefined}>
              <input type="radio" name="instrument" value={stock.id} checked={state.draft.instrumentId === stock.id} onChange={() => edit({ ...state.draft, instrumentId: stock.id }, 'instrument')} />
              <span className={styles.plaqueSymbol}>{stock.symbol}</span>
              <span className={styles.plaqueName}>{stock.name}</span>
            </label>
          ))}
        </fieldset>
        <p className={styles.product}>{instrument ? `${instrument.symbol} · Coinbase-issued token on Base` : 'Coinbase Tokenized Stocks on Base.'}</p>
        <DictationControl
          isRecording={isRecording}
          isTranscribing={isTranscribing}
          holdMode={holdMode}
          setHoldMode={setHoldMode}
          holdReleaseRef={holdReleaseRef}
          startRecording={startRecording}
          stopRecording={stopRecording}
          dictState={dictState}
          provenance={provenance}
        />
        <div className={styles.fields}>
          <div>
            <label htmlFor="side">Instruction</label>
            <select
              id="side"
              data-flash={flash === 'side' ? 'true' : undefined}
              value={sideRequired ? '' : state.draft.side}
              required={sideRequired}
              onChange={e => edit({ ...state.draft, side: e.target.value as 'buy' | 'sell', unit: e.target.value === 'buy' ? 'USDC' : 'token', amount: '' } as TradeIntent, 'side')}
            >
              {sideRequired && <option value="" disabled>Buy or sell</option>}
              <option value="buy">Buy</option>
              <option value="sell">Sell</option>
            </select>
          </div>
          <div>
            <label htmlFor="amount">{state.draft.side === 'buy' ? 'USDC to spend' : `${instrument?.symbol || 'Stock'} tokens to sell`}</label>
            <input
              id="amount"
              data-flash={flash === 'amount' ? 'true' : undefined}
              inputMode="decimal"
              autoComplete="off"
              placeholder={state.draft.side === 'buy' ? 'Amount in USDC' : 'Token quantity'}
              maxLength={40}
              value={state.draft.amount}
              onFocus={() => setTyping(true)}
              onBlur={() => setTyping(false)}
              onChange={e => edit({ ...state.draft, amount: e.target.value }, 'amount')}
              required
            />
          </div>
        </div>
        <div className={styles.amountChips} role="group" aria-label="Quick amounts">
          {AMOUNT_CHIPS[state.draft.side].map(value => (
            <button
              key={value}
              type="button"
              className={styles.amountChip}
              data-active={state.draft.amount === value ? 'true' : 'false'}
              aria-label={`Set amount to ${value} ${state.draft.unit}`}
              onClick={() => edit({ ...state.draft, amount: value }, 'amount')}
            >
              {state.draft.side === 'buy' ? `$${value}` : value}
            </button>
          ))}
        </div>
        <button className={styles.primary} type="submit" disabled={sideRequired}>{SLIP_ACTIONS.price}<span aria-hidden="true">→</span></button>
      </form>
      <Drawer
        className={styles.productDetails}
        trigger="Product dossier"
        title="Product dossier"
        testId="product-dossier-panel"
      >
        <p className={styles.dossierHeading}>{instrument ? instrument.name : 'Coinbase Tokenized Stocks'}<span>PRODUCT INFORMATION · NOT PROOF OF OWNERSHIP</span></p>
        <ProductTerms instrument={instrument} live={liveMode} onEducationDismiss={remindAfterEducation} />
      </Drawer>
      <p className={styles.paperFoot}>Your instruction. Your decision.</p>
    </>
  );
}

/** The mic on the ticket — hold-to-talk on touch, tap-to-toggle on mouse.
    Shared by the Compact form and the Room's written slip. */
function DictationControl({
  isRecording,
  isTranscribing,
  holdMode,
  setHoldMode,
  holdReleaseRef,
  startRecording,
  stopRecording,
  dictState,
  provenance,
}: {
  isRecording: boolean;
  isTranscribing: boolean;
  holdMode: boolean;
  setHoldMode: (next: boolean) => void;
  holdReleaseRef: MutableRefObject<number>;
  startRecording: () => void | Promise<void>;
  stopRecording: () => void | Promise<void>;
  dictState: { status: string; error?: string | null; transcript?: string | null };
  provenance: DictationProvenance | null;
}) {
  return (
    <>
      <div className={styles.dictationBar}>
        <button
          type="button"
          className={styles.dictationButton}
          data-recording={isRecording ? 'true' : undefined}
          data-transcribing={isTranscribing ? 'true' : undefined}
          disabled={isTranscribing}
          onPointerDown={e => {
            if (e.pointerType === 'mouse' || isTranscribing) return;
            e.preventDefault();
            try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* older Safari */ }
            setHoldMode(true);
            void startRecording();
          }}
          onPointerUp={e => {
            if (e.pointerType === 'mouse' || !holdMode) return;
            holdReleaseRef.current = Date.now();
            setHoldMode(false);
            void stopRecording();
          }}
          onPointerCancel={() => {
            if (!holdMode) return;
            holdReleaseRef.current = Date.now();
            setHoldMode(false);
            void stopRecording();
          }}
          onContextMenu={e => { e.preventDefault(); }}
          onClick={() => {
            if (Date.now() - holdReleaseRef.current < 700) return;
            if (isRecording) void stopRecording();
            else void startRecording();
          }}
          aria-label={isRecording ? 'Stop — transcribe what I said' : 'Fill the ticket by voice'}
        >
          <span className={styles.dictationDot} data-recording={isRecording ? 'true' : undefined} data-transcribing={isTranscribing ? 'true' : undefined} />
          {isRecording ? (
            <>
              {holdMode ? 'Listening… release to finish' : 'Listening… tap to finish'}
              <span className={styles.dictationWaveform} aria-hidden="true">
                <i /><i /><i /><i /><i /><i />
              </span>
            </>
          ) : isTranscribing ? 'Writing it down…' : dictState.status === 'error' ? 'Try voice again' : 'Fill ticket by voice'}
        </button>
        <span className={styles.dictationBadge}>No call · You confirm</span>
      </div>
      {isRecording && (
        <p className={styles.dictationHint} role="status">
          {holdMode ? 'Keep holding — say the stock and the amount, then release.' : 'Say the stock and the amount, then tap again.'}
        </p>
      )}
      {isTranscribing && <p className={styles.dictationHint} role="status">Writing it down…</p>}
      {dictState.status === 'error' && dictState.error && (
        <p className={styles.dictationError} role="alert">{dictState.error}</p>
      )}
      {dictState.transcript && (
        <p className={styles.dictationTranscript} role="status">
          <em>You said</em>
          &ldquo;{dictState.transcript}&rdquo;
          {provenance && (
            <span className={styles.dictationSeal} title="A record of what was heard — not a trade.">
              Heard · {provenance.shortSeal}
            </span>
          )}
        </p>
      )}
    </>
  );
}
