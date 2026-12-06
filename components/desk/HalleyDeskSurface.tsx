'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type SyntheticEvent } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { DeskObjects } from './BrokerageRoom';
import { DeskRoom } from './DeskRoom';
import { EvidencePanel, EvidenceRow } from './EvidencePanel';
import { ModeStamp } from './ModeStamp';
import { HalleyPlate } from './HalleyPlate';
import { ReceiverShell } from './ReceiverShell';
import { useDeskPresentation } from '@/lib/desk/use-desk-presentation';
import { useLineHotkey } from '@/lib/desk/use-line-hotkey';
import type { DeskPresentation } from '@/lib/desk-presentation';
import { projectHalleyToRoom } from '@/lib/meteora/room-presentation';
import room from './HalleyRoom.module.css';
import {
  CURVE_HINTS,
  CURVE_WEIGHT_SHAPES,
  HALLEY_EXAMPLE,
  HOUSE_SUPPLY,
  LAUNCH_SIZE_PRESETS,
  LAUNCH_SIZE_SPECS,
  SECTION_FOR_FIELD,
  houseGraduation,
  isBlankDraft,
  matchingLaunchSizePreset,
  usesHouseEconomics,
  missingLaunchFields,
  stageLabel,
} from '@/lib/meteora/plate';
import { RING_EXAMPLES } from '@/lib/desk/ui-copy';
import { HalleyLaunchCard, type CardHeard } from './HalleyLaunchCard';
import { LastFilingLine } from './LastFilingLine';
import { useLatestFiling } from '@/lib/trading/useLatestFiling';
import { countRetrieval } from '@/lib/funnel/client';
import plate from './HalleyPlate.module.css';
import { useDetailDensity } from '@/lib/desk/detail-density';
import { useReviewClock } from '@/lib/trading/useReviewClock';
import { HALLEY_QUOTE_MINTS } from '@/lib/meteora/catalog';
import { LAUNCH_CURVE_PRESETS, type HalleyDraft, type LaunchCurvePreset } from '@/lib/meteora/contracts';
import { halleyLiveIntent, liveStatusFromResponse, type HalleyLiveStatus } from '@/lib/meteora/live-status';
import { SOLANA_INSTRUMENTS } from '@/lib/solana/catalog';
import type { HalleyPaperRecord } from '@/lib/meteora/paper';
import type { useTradingDesk } from '@/lib/trading/useTradingDesk';
import styles from './WorkingDesk.module.css';

const RoomPresentation = dynamic(
  () => import('./RoomPresentation').then(module => module.RoomPresentation),
  { ssr: false },
);

const HalleyCall = dynamic(() => import('./HalleyCall').then(m => m.HalleyCall), { ssr: false });
/* After-filing surfaces load only when a launch is filed — the canvas
   share card and the replay tape never weigh on the drafting path. */
const HalleyWatch = dynamic(() => import('./HalleyWatch').then(m => m.HalleyWatch), { ssr: false });
const HalleyShareCard = dynamic(() => import('./HalleyShareCard').then(m => m.HalleyShareCard), { ssr: false });
const HalleyLaunchCelebration = dynamic(() => import('./HalleyLaunchCelebration').then(m => m.HalleyLaunchCelebration), { ssr: false });

/** The three slip sections, in order. They share a `name`, which is what makes
    them mutually exclusive — see the fold ownership note in the surface. */
const STEP_FOLDS = ['halley-step-1', 'halley-step-2', 'halley-step-3'] as const;

const HalleyLiveLaunch = dynamic(
  () => import('./HalleyLiveLaunch').then(m => m.HalleyLiveLaunch),
  { ssr: false },
);

type Desk = ReturnType<typeof useTradingDesk>;

function money(value: string | null | undefined): string {
  if (!value) return '—';
  const n = Number(value);
  if (!Number.isFinite(n)) return value;
  return n >= 100 ? n.toFixed(2) : n.toPrecision(4);
}

function recordLine(record: HalleyPaperRecord): string {
  const i = record.estimate.intent;
  return `Launch ${i.symbol} · ${i.quoteSymbol} quote · ${i.curve}`;
}

type AnchorPosture = {
  symbol: string;
  basis: 'pyth-pro' | 'onchain' | 'none';
  markUsd: string | null;
  restingEquityUsd: string | null;
  differenceBps: string | null;
};

/** The projected curve as inline SVG — sparkline of the estimate's path.
    The path traces itself on arrival and a comet settles at graduation:
    the observatory's whole motif in one motion. A resting equity mark —
    same quote units only — draws as a dashed rule so the onchain
    divergence is *seen*, not just asserted. */
function LaunchCurve({ path, restingQuote }: {
  path: readonly { progress: string; priceQuote: string }[];
  restingQuote?: number | null;
}) {
  const drawn = useMemo(() => {
    const ys = path.map(p => Number(p.priceQuote)).filter(Number.isFinite);
    if (ys.length < 2) return null;
    let min = Math.min(...ys), max = Math.max(...ys);
    /* Include the resting mark in the domain only when it stays within a
       readable band — beyond ~15% the rule would flatten the curve into
       noise; the evidence rows still carry the gap. */
    let resting: number | null = null;
    if (restingQuote && Number.isFinite(restingQuote) && restingQuote > 0) {
      const mid = (min + max) / 2 || 1;
      if (Math.abs(restingQuote - mid) / mid <= 0.15) {
        resting = restingQuote;
        min = Math.min(min, resting); max = Math.max(max, resting);
      }
    }
    const span = max - min;
    const y = (price: number) => Number((span === 0 ? 15 : 28 - ((price - min) / span) * 24).toFixed(1));
    const pts = path.map(p => ({
      x: Number((Number(p.progress) * 100).toFixed(1)),
      y: y(Number(p.priceQuote)),
    }));
    return {
      d: pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' '),
      end: pts[pts.length - 1],
      restY: resting !== null ? y(resting) : null,
    };
  }, [path, restingQuote]);
  if (!drawn) return null;
  return (
    /* key on the path so each fresh estimate re-runs the transit */
    <svg key={drawn.d} viewBox="0 0 100 30" className={styles.launchCurve} role="img"
      aria-label={drawn.restY !== null ? 'Projected curve path — dashed rule marks the resting equity mark' : 'Projected curve path'}>
      {drawn.restY !== null && (
        <line className={styles.launchCurveResting} x1="0" x2="100" y1={drawn.restY} y2={drawn.restY} strokeDasharray="2.5 2" strokeWidth="0.9">
          <title>Resting equity mark — the tape sleeps, the curve reads the onchain price</title>
        </line>
      )}
      <path d={drawn.d} fill="none" stroke="currentColor" strokeWidth="1.2" />
      <circle className={styles.launchCurveComet} cx={drawn.end.x} cy={drawn.end.y} r="1.6" fill="currentColor" />
    </svg>
  );
}

/** The preset's liquidity profile in miniature — the shape the curve
    actually carries, shown before the estimate runs. */
function CurveGlyph({ preset }: { preset: LaunchCurvePreset }) {
  const shape = CURVE_WEIGHT_SHAPES[preset];
  const max = Math.max(...shape);
  return (
    <svg viewBox="0 0 32 12" className={plate.curveGlyph} aria-hidden="true" focusable="false">
      {shape.map((w, i) => {
        const h = 2 + (w / max) * 8;
        return <rect key={i} x={i * 2} y={12 - h} width="1.4" height={h} fill="currentColor" />;
      })}
    </svg>
  );
}

/** Jump a caller to a draft field: scroll always, focus when focusable. */
function jumpToId(id: string, focus = false) {
  const el = document.getElementById(id);
  if (!el) return;
  /* A field inside a collapsed step can't take focus — open its fold first.
     Also open all ancestor details elements so nested targets (like fields
     inside Fine-tune) are revealed too. */
  let curr: HTMLElement | null = el;
  while (curr) {
    if (curr instanceof HTMLDetailsElement && !curr.open) curr.open = true;
    curr = curr.parentElement;
  }
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  if (focus && (el instanceof HTMLInputElement || el instanceof HTMLButtonElement)) {
    el.focus({ preventScroll: true });
  }
}

/** Map a `missingLaunchFields` label to the element that fixes it. */
function fieldIdForMissing(field: string): string {
  switch (field) {
    case 'tracker name': return 'halley-name';
    case 'symbol': return 'halley-symbol';
    case 'supply': return 'halley-supply';
    case 'graduation line': return 'halley-grad';
    default: return 'halley-step-2';
  }
}

/** Which of the three slip folds is current: name → anchor and quote →
    economics, following `missingLaunchFields` order. */
function slipStep(draft: HalleyDraft): 1 | 2 | 3 {
  if (!draft.name?.trim() || !draft.symbol) return 1;
  if (!draft.quoteSymbol) return 2;
  return 3;
}

/** The estimate's reading as a broker's note — separate clauses when the
    estimate carries them, the joined sentence for older records. */
function AssumptionNote({ estimate }: { estimate: { assumptions: string; assumptionClauses?: readonly string[] } }) {
  if (!estimate.assumptionClauses || estimate.assumptionClauses.length === 0) {
    return <p>{estimate.assumptions}</p>;
  }
  return (
    <ul className={styles.assumptionClauses}>
      {estimate.assumptionClauses.map((clause, i) => <li key={i}>{clause}</li>)}
    </ul>
  );
}

function HalleyRecordView({ record, onClose, onRemove }: {
  record: HalleyPaperRecord;
  onClose: () => void;
  onRemove: (id: string) => void;
}) {
  const e = record.estimate;
  return (
    <section className={styles.ticket} aria-labelledby="halley-record-title" data-ticket-view="record">
      <div className={styles.paperTop}>
        <span>FILED PAPER · HALLEY</span>
        <span className={styles.paperNumber}>{record.id.slice(0, 8)}</span>
      </div>
      <h1 id="halley-record-title">{recordLine(record)}</h1>
      <div className={styles.ticketSurface}>
        <p>Filed {new Date(record.createdAt).toLocaleString()} — a paper launch intent. No mint was created and nothing settled.</p>
        <LaunchCurve path={e.path} restingQuote={
          e.anchor?.source === 'onchain' && e.anchor.restingEquity && e.intent.quoteSymbol === 'USDC'
            ? Number(e.anchor.restingEquity.equityUsd)
            : null
        } />
        <EvidencePanel
          titleId="halley-record-curve"
          eyebrow="CURVE"
          title="As filed"
          status="ready"
          body={(
            <>
              <EvidenceRow label="Opens" value={`${money(e.openingPriceQuote)} ${e.intent.quoteSymbol}`} source={e.anchor ? `Pyth ${e.anchor.symbol} anchor` : 'unanchored'} />
              <EvidenceRow label="Graduates" value={`${money(e.graduationPriceQuote)} ${e.intent.quoteSymbol}`} source={`${e.intent.graduationQuote} ${e.intent.quoteSymbol} collected → DAMM v2`} />
            </>
          )}
          about={<AssumptionNote estimate={e} />}
        />
        <div className={styles.slipActions}>
          <button type="button" className={styles.primary} onClick={onClose}>Back to the desk</button>
          <button type="button" className={styles.secondary} onClick={() => onRemove(record.id)}>Remove this record</button>
        </div>
      </div>
    </section>
  );
}

/**
 * Halley's desk — Meteora DBC launches on Solana. Name a tracker token, pick
 * the anchor equity and the quote asset, see the projected curve, file a
 * paper launch. When live flags are on, a wallet-signed launch ceremony
 * mounts below the slip.
 * Voice may draft and estimate; it never signs.
 */
export function HalleyDeskSurface({ desk }: { desk: Desk }) {
  const halley = desk.halley;
  const reviewNow = useReviewClock(halley.state.stage === 'review');
  // Bootstrap still; the shared preference hook applies Room only after hydration.
  const [presentationMode, applyMode] = useState<DeskPresentation>('compact');
  const [lineLive, setLineLive] = useState(false);
  /* The caller just spoke and the line has not answered yet — the card waits
     visibly. Set on the user's caption, retired the moment Halley speaks
     (her answer may be words, a write, or a refusal). */
  const [awaitingLine, setAwaitingLine] = useState(false);
  /* The runtime status endpoint is the only authority for the live path —
     the build-time flag never shows live on its own (Jesse's probe pattern). */
  const [liveStatus, setLiveStatus] = useState<HalleyLiveStatus>('checking');
  const [liveWasEnabled, setLiveWasEnabled] = useState(false);
  const [statusRetry, setStatusRetry] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void fetch('/api/desk/halley/live/status', { cache: 'no-store' })
      .then(async res => {
        const body = await res.json().catch(() => null) as { enabled?: boolean } | null;
        const next = liveStatusFromResponse(res.status, body);
        if (!cancelled) {
          setLiveStatus(next);
          if (next === 'enabled') setLiveWasEnabled(true);
        }
      })
      .catch(() => { if (!cancelled) setLiveStatus('unavailable'); });
    return () => { cancelled = true; };
  }, [statusRetry]);
  /* The caller's selected path. Paper is the SSR-first stance; live becomes
     the default only once the probe says it is open — and never over an
     explicit paper choice. A call connected or ringing before the probe
     resolves pins the then-effective mode so a late answer can never
     recontextualize a live voice session. */
  const [modeChosen, setModeChosen] = useState<'paper' | 'live' | null>(null);
  const [liveBusy, setLiveBusy] = useState(false);
  const [callRinging, setCallRinging] = useState(false);
  const liveIntent = halleyLiveIntent(modeChosen, liveStatus, liveWasEnabled);
  const mode = liveIntent && liveStatus === 'enabled' ? 'live' : 'paper';
  const pinModeForCall = useCallback(() => {
    setModeChosen(m => m ?? mode);
  }, [mode]);
  const handleLineLive = useCallback((live: boolean) => {
    setLineLive(live);
    if (!live) setAwaitingLine(false);
    if (live) pinModeForCall();
  }, [pinModeForCall]);
  const handleRinging = useCallback((ringing: boolean) => {
    setCallRinging(ringing);
    if (ringing) pinModeForCall();
  }, [pinModeForCall]);
  const callActive = lineLive || callRinging;
  const chooseMode = (next: 'paper' | 'live') => {
    if (next === mode) return;
    if (callActive) {
      setViewNotice('End or cancel the call before changing modes. Your launch instruction stays here.');
      return;
    }
    if (liveBusy) {
      setViewNotice('The wallet ceremony is in motion — let it settle before changing modes.');
      return;
    }
    if (next === 'live' && liveStatus !== 'enabled') {
      setViewNotice(liveStatus === 'checking'
        ? 'Still checking whether the live launch path is open on this deployment.'
        : 'The live launch path is not open on this deployment right now — paper stays available.');
      return;
    }
    setViewNotice(null);
    setModeChosen(next);
  };
  const setMode = useDeskPresentation('halley', applyMode, halley.historyReady);
  const roomView = presentationMode === 'room';
  const [viewNotice, setViewNotice] = useState<string | null>(null);
  const changeView = (mode: DeskPresentation) => {
    if (mode === presentationMode) return;
    if (callActive) {
      setViewNotice('End or cancel the call before changing views. Your launch instruction stays here.');
      return;
    }
    setViewNotice(null);
    setLineLive(false);
    setMode(mode);
  };
  useLineHotkey();
  const projection = projectHalleyToRoom({
    stage: halley.state.stage,
    foreground: halley.foreground.kind,
    live: lineLive,
  });
  const reviewing = halley.foreground.kind === 'quotation';
  const receiverStage = reviewing || halley.foreground.readonly
    ? 'confirmation' as const
    : lineLive || halley.inFlight ? 'conversation' as const : 'arrival' as const;

  /* A launch just filed lands on the saved block — the comet, the watch and
     the share card — not on its archive view. The desk still names the
     receipt as its foreground (voice reads it); only the surface yields.
     Reopening any record from the ledger still shows the record view. */
  const justFiled = halley.state.stage === 'saved' && halley.state.estimate?.id === halley.viewedRecordId;
  const viewed = halley.viewedRecordId && !justFiled
    ? halley.records.find(record => record.id === halley.viewedRecordId) ?? null
    : null;

  const filing = useLatestFiling();
  /* A receipt means a record just filed — the room's printer holds its chit. */
  const filedAt = halley.foreground.kind === 'receipt'
    ? halley.records.find(record => record.id === halley.foreground.recordId)?.createdAt ?? null
    : null;
  const estimate = halley.state.stage === 'review' || halley.state.stage === 'saved' ? halley.state.estimate : null;
  const expired = halley.state.stage === 'review' && estimate !== null && reviewNow >= estimate.expiresAt;
  const secondsLeft = estimate ? Math.max(0, Math.ceil((estimate.expiresAt - reviewNow) / 1000)) : 0;

  const draft = halley.state.draft;
  const missing = missingLaunchFields(draft);
  const complete = missing.length === 0;
  const blank = halley.state.stage === 'draft' && isBlankDraft(draft);
  const curveHint = CURVE_HINTS[draft.curve ?? 'equity-pair'];
  /* Stepped accordion state — the desk's own step function decides which
     section stands open (canon: one thing per screen). Completed steps
     collapse to their summary chips; headings stay verbatim for tests. */
  const nameSummary = [draft.name?.trim() || null, draft.symbol || null].filter(Boolean).join(' · ');
  const anchorSummary = [draft.anchorSymbol || 'Unanchored', draft.quoteSymbol || null].filter(Boolean).join(' → ');
  /* Delight: hearables that do work, an accordion that respects the hand,
     a living one-line summary, and a small arrival on review/file. */
  const [chipNote, setChipNote] = useState<string | null>(null);
  const edit = halley.edit;
  /* The slip follows the conversation: whichever field was written last owns
     the open section. The desk records that on every edit path, so a spoken
     change and a tapped one both answer the same way. */
  const spokenSection = halley.state.lastWritten ? SECTION_FOR_FIELD[halley.state.lastWritten] : null;
  const current = slipStep(draft);
  /* One section open. The browser owns it: the three folds share a `name`, so
     exclusivity — and keyboard, screen-reader and find-in-page support —
     come from the platform, and React never reasserts `open` against the
     caller's hand. That is the whole reason this is not a controlled
     accordion: the old one took the desk into its error boundary when a
     toggle handler read a pooled event.

     The desk only nudges. When the section that should be open changes, that
     one opens; a caller who opened or closed something else is left alone.
     A null section means the slip is complete and rests on its chips. */
  const desiredSection: string | null = spokenSection
    ?? (current === 1 ? 'halley-step-1'
      : current === 2 ? 'halley-step-2'
        : complete ? null : 'halley-step-3');
  /* The desk's subtree can remount after the first effect pass — the foyer
     settles its deep link, the records finish loading — and a remounted
     fold comes back closed. A stable ref callback is what reapplies the
     section on every mount; the effect below only handles changes. This is
     still nudge, not control: nothing re-asserts `open` on later renders. */
  const desiredSectionRef = useRef<string | null>(desiredSection);
  const foldRef = useCallback((el: HTMLDetailsElement | null) => {
    if (el) el.open = el.id === desiredSectionRef.current;
  }, []);
  useEffect(() => {
    desiredSectionRef.current = desiredSection;
    for (const id of STEP_FOLDS) {
      const el = document.getElementById(id);
      if (el instanceof HTMLDetailsElement) el.open = id === desiredSection;
    }
  }, [desiredSection]);
  /* Voice is the zoom: a tool that explains rather than edits asks the slip
     to open on the thing being explained (`explain_concept` → uiReveal). */
  const uiReveal = halley.uiReveal;
  useEffect(() => {
    if (uiReveal) jumpToId(uiReveal.target);
  }, [uiReveal]);
  /* Semantic zoom: 'full' opens the folded fine detail — the per-field help
     folds, the orientation fold, and the call's whole-tape fold — once, on
     the change; afterwards the hand rules again. */
  const [density, setDensity] = useDetailDensity();
  useEffect(() => {
    const open = density === 'full';
    document
      .querySelectorAll<HTMLDetailsElement>('details[class*="assumptionsFold"], details[class*="productDetails"], details[class*="captionHistory"]')
      .forEach(el => { el.open = open; });
  }, [density]);
  /* Working depth presets & Fine-tune session persistence.
     Fine-tune remembers being open for the rest of the session. */
  const [fineTuneOpen, setFineTuneOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return sessionStorage.getItem('claflin.halley.fine-tune') === 'true';
    } catch {
      return false;
    }
  });
  const onFineTuneToggle = useCallback((open: boolean) => {
    setFineTuneOpen(open);
    try {
      sessionStorage.setItem('claflin.halley.fine-tune', String(open));
    } catch {}
  }, []);
  const activePreset = matchingLaunchSizePreset(draft);

  /* Scroll compensation: when a fold closes above the section being opened,
     measure the clicked summary's position and restore it in the same frame
     so the tapped section stays under the caller's finger. */
  const onFieldsClick = useCallback((event: React.MouseEvent<HTMLElement>) => {
    const summary = (event.target as HTMLElement).closest('summary');
    if (!summary) return;
    const topBefore = summary.getBoundingClientRect().top;
    /* After the default toggle has run; reading layout forces it before
       paint, so the correction never shows as a jump. */
    setTimeout(() => {
      const topAfter = summary.getBoundingClientRect().top;
      const delta = topAfter - topBefore;
      if (Math.abs(delta) > 1) {
        window.scrollBy({ top: delta, behavior: 'instant' });
      }
    }, 0);
  }, []);

  /* Section completion feedback: a subtle tick lands with the house stamp
     thud at a tenth of the filing's weight. */
  const prevCompleted = useRef({ s1: false, s2: false, s3: false });
  useEffect(() => {
    const s1 = Boolean(draft.name?.trim() && draft.symbol);
    const s2 = Boolean(s1 && draft.quoteSymbol);
    const s3 = Boolean(s2 && draft.supply && draft.graduationQuote);
    const prev = prevCompleted.current;
    if ((!prev.s1 && s1) || (!prev.s2 && s2) || (!prev.s3 && s3)) {
      void import('@/lib/sounds').then(({ playStampTick }) => playStampTick()).catch(() => {});
    }
    prevCompleted.current = { s1, s2, s3 };
  }, [draft.name, draft.symbol, draft.quoteSymbol, draft.supply, draft.graduationQuote]);
  /* Pencil and ink: a value the house pencilled reads lighter and slightly
     italic with a house mark until the caller touches it; touching flips the
     origin, which remounts the span and inks it in. No labels to read. */
  const marked = (field: keyof HalleyDraft, text: ReactNode) => {
    const origin = halley.state.pencil[field];
    const house = origin === 'house';
    return (
      <span
        key={`${field}:${origin ?? 'caller'}`}
        className={house ? plate.pencil : plate.inked}
        data-pencil={origin ?? 'caller'}
      >
        {text}
        {house && <span className={plate.houseMark} aria-hidden="true">house</span>}
      </span>
    );
  };
  const supplyText = draft.supply ? Number(draft.supply).toLocaleString('en-US') : '—';
  const gradText = draft.graduationQuote ? `${draft.graduationQuote} ${draft.quoteSymbol ?? ''}`.trim() : '—';
  const econSummary = (
    <>
      {draft.curve ?? 'equity-pair'} · {marked('supply', supplyText)} supply · grad {marked('graduationQuote', gradText)}
    </>
  );
  /* Mode states: before the caller has begun, the slip orients them; once a
     draft carries intent, settled orientation recedes so the open step and
     its one primary action are what the eye lands on. */
  const started = !blank || halley.state.stage !== 'draft';
  /* A blank slip is voice-first (canon rule 2): the lead, the ghost, the
     hearables and one quiet "Fill by hand". The form, its button and its
     "still needed" list appear once something is written — or on request. */
  const [customising, setCustomising] = useState(false);
  const showSlip = customising;
  /* Starting over — discard or a new instruction — returns the next slip to
     its voice-first blank, whoever filled the last one. */
  /* What the card answers: the line's newest write or explanation. Either
     one retires when the caller's own hand edits the draft. */
  const lineWrite = halley.lineWrite;
  const uiRevealForCard = halley.uiReveal;
  const cardHeard = useMemo<CardHeard | null>(() => {
    const write = lineWrite
      ? { kind: lineWrite.kind, said: lineWrite.said, note: lineWrite.note, at: lineWrite.at }
      : null;
    const reveal = uiRevealForCard ? { target: uiRevealForCard.target, at: uiRevealForCard.at } : null;
    if (write && reveal) return write.at >= reveal.at ? write : reveal;
    return write ?? reveal;
  }, [lineWrite, uiRevealForCard]);
  /* The record a filing just wrote — the watch and the share card read it. */
  const filedRecord = halley.state.stage === 'saved' && estimate
    ? halley.records.find(record => record.id === estimate.id) ?? null
    : null;
  const startOver = () => { setCustomising(false); halley.cancel(); };
  const productLine = (
    <p className={styles.product}>
      Project a tracker-token launch curve on Meteora using an equity mark
      or an unanchored starting price.
      {mode === 'live'
        ? ' A live launch deploys from your own wallet — you are the token’s creator.'
        : ' Paper only: no token is minted.'}
      {' '}A tracker is not stock ownership.
    </p>
  );
  const pathChooser = (
    <>
      <div id="halley-path" role="group" aria-label="Launch path" className={styles.amountChips} data-halley-mode={mode}>
        <button type="button" className={styles.amountChip} aria-pressed={mode === 'live'} data-active={mode === 'live'} onClick={() => chooseMode('live')}>
          Create a real token
        </button>
        <button type="button" className={styles.amountChip} aria-pressed={mode === 'paper'} data-active={mode === 'paper'} onClick={() => chooseMode('paper')}>
          Explore on paper
        </button>
      </div>
    </>
  );
  /* The path's plain reading lives behind its fold once chosen — the mode
     stamp and the foot already say it on the open slip (canon rule 5). */
  const pathHint = (
    <p className={plate.hint}>
      {mode === 'live'
        ? 'Live path — your wallet creates and signs the mint; voice and this slip only draft and estimate.'
        : 'Paper path — project the curve and file a record in this browser; nothing is minted.'}
    </p>
  );
  const preflight = mode === 'live' && halley.state.stage === 'draft' && (
    <div className={plate.preflight}>
      <p>
        Before you draw the 60-second estimate: connect your Solana wallet and confirm you may launch.
        You will review fresh figures before any signature.
      </p>
      <a href="#halley-live">Set up wallet first</a>
    </div>
  );
  /* The one-line reading of the slip: same figures as the fold summaries,
     same pencil marks, so a glance and a zoom never disagree. */
  const slipLine = (
    <>
      {draft.symbol || '—'} · {draft.anchorSymbol || 'Unanchored'} → {draft.quoteSymbol || '—'} · {draft.curve ?? 'equity-pair'} · {marked('supply', supplyText)} · grad {marked('graduationQuote', gradText)}
    </>
  );
  const applyHearable = (line: string) => {
    if (liveBusy) return;
    if (/aaplx/i.test(line)) {
      edit({ quoteSymbol: 'AAPLx' });
      setChipNote('Quoted in AAPLx — the opening reads as an equity ratio.');
      jumpToId('halley-step-2');
    } else if (/nvidia/i.test(line)) {
      edit({
        name: draft.name ?? HALLEY_EXAMPLE.name,
        symbol: draft.symbol ?? HALLEY_EXAMPLE.symbol,
        anchorSymbol: 'NVDA',
        quoteSymbol: draft.quoteSymbol ?? HALLEY_EXAMPLE.quoteSymbol,
      });
      setChipNote('Anchored to NVIDIA — the house filled anything still empty. Review it, or adjust.');
      jumpToId('halley-step-3');
    } else if (/draw the curve/i.test(line)) {
      if (complete && halley.state.stage === 'draft') {
        halley.estimate();
      } else if (missing[0]) {
        jumpToId(fieldIdForMissing(missing[0]), true);
        setChipNote(`Almost — ${missing.length} left before Halley can draw the curve.`);
      }
    }
  };

  /* Enter in a launch field walks the slip like the chips do: jump to the
     first missing field, or send the estimate when the draft is complete. */
  const onFieldEnter = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || liveBusy) return;
    event.preventDefault();
    if (complete && halley.state.stage === 'draft') halley.estimate();
    else if (missing[0]) jumpToId(fieldIdForMissing(missing[0]), true);
  };
  /* Auto-advance: finishing a step opens the next and lands on the first
     missing field. The nudge effect above owns which fold opens; this only
     moves the caller to the field that still needs an answer. */
  const prevStep = useRef(current);
  useEffect(() => {
    const before = prevStep.current;
    prevStep.current = current;
    if (current > before && !blank && missing[0]) {
      jumpToId(fieldIdForMissing(missing[0]), true);
    }
  }, [current, blank, missing]);
  /* Arrival: review scrolls + focuses its heading; filing lands the stamp's
     thud and returns to the ticket head. Reduced-motion callers still get
     the focus move without the smooth travel. */
  const prevStage = useRef(halley.state.stage);
  useEffect(() => {
    const before = prevStage.current;
    prevStage.current = halley.state.stage;
    /* Stage moves retire the hearable's confirmation — it describes the
       click that made it, not whatever happens next. */
    if (before !== halley.state.stage) setChipNote(null);
    if (before === 'estimating' && halley.state.stage === 'review') {
      const el = document.getElementById('halley-review-heading');
      el?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      (el as HTMLElement | null)?.focus?.({ preventScroll: true });
    }
    if (halley.state.stage === 'saved' && before !== 'saved') {
      void import('@/lib/sounds').then(({ playStampThud }) => playStampThud()).catch(() => {});
      document.getElementById('halley-ticket-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [halley.state.stage]);

  /* Live anchor posture — which basis would anchor right now, read at
     selection time so the slip itself tells the session story: tape awake
     → Pyth; tape resting → the onchain mark, with the gap shown. */
  const [posture, setPosture] = useState<AnchorPosture | null>(null);
  useEffect(() => {
    if (!draft.anchorSymbol) return;
    let cancelled = false;
    void fetch(`/api/desk/halley/anchor-posture?anchor=${encodeURIComponent(draft.anchorSymbol)}`)
      .then(async res => (res.ok ? res.json() : null))
      .then(body => { if (!cancelled && body) setPosture(body as AnchorPosture); })
      .catch(() => { /* posture is indicative — the estimate is authoritative */ });
    return () => { cancelled = true; };
  }, [draft.anchorSymbol]);

  /* The resting equity mark drawn as a rule on the curve — only when the
     quote is USDC so both prices share units. */
  const restingQuote = estimate?.anchor?.source === 'onchain'
    && estimate.anchor.restingEquity
    && estimate.intent.quoteSymbol === 'USDC'
    ? Number(estimate.anchor.restingEquity.equityUsd)
    : null;
  /* The ceremony binds to the reviewed estimate's intent only — never a
     draft, never a lapsed estimate. */
  const reviewIntent = halley.state.stage === 'review' && estimate && !expired
    ? estimate.intent
    : null;

  const work = (
    <div className={room.work} data-halley-presentation={presentationMode}>
      {roomView && (
        <div className={room.sky} aria-hidden="true">
          <svg viewBox="0 0 1000 340" fill="none" preserveAspectRatio="xMidYMin slice" focusable="false">
            <path d="M-80 285 Q360 -160 1040 190" stroke="currentColor" strokeWidth=".7" strokeDasharray="2 9" />
            <path d="M640 132 L810 38 M640 132 L792 62 M640 132 L765 80" stroke="currentColor" strokeWidth="1" />
            <circle cx="640" cy="132" r="3" fill="currentColor" />
            {/* The comet transits the orbit on a slow clock — the observatory
                breathes without a word of copy. Reduced motion stills it. */}
            <circle r="1.6" fill="currentColor" className={room.skyComet}>
              <animateMotion dur="90s" repeatCount="indefinite" path="M-80 285 Q360 -160 1040 190" />
            </circle>
            <g fill="currentColor">
              <circle cx="90" cy="95" r="1" /><circle cx="300" cy="36" r="1.5" />
              <circle cx="490" cy="74" r="1" /><circle cx="860" cy="140" r="1.2" />
              <circle cx="940" cy="58" r="1" /><circle cx="420" cy="188" r="1" />
            </g>
          </svg>
        </div>
      )}
      <ModeStamp
        live={mode === 'live'}
        presentation={presentationMode}
        hint="Anchored launch curves on Meteora DBC — estimates are projections, never orders."
        market="SOLANA · HALLEY"
      >
        {!roomView && (
          <div className={styles.presentationToggle} role="group" aria-label="Desk presentation">
            <button type="button" className={styles.presentationButton} data-room-opt aria-pressed={false} onClick={() => changeView('room')}>Room</button>
            <button type="button" className={styles.presentationButton} aria-pressed={true} onClick={() => changeView('compact')}>Compact</button>
          </div>
        )}
      </ModeStamp>
      {viewNotice && <p className={room.caption} role="status">{viewNotice}</p>}
      {roomView && <p className={room.caption}>The observatory · projected curves, not orders</p>}
      <div className={`${styles.grid} ${roomView ? room.roomGrid : ''}`} data-presentation={presentationMode} data-foreground={halley.foreground.kind}>
        {!roomView && <>
          <div className={styles.deskSurface} aria-hidden="true"><span>CLAFLIN &amp; CO.</span></div>
          <DeskObjects />
        </>}
        <aside className={styles.support} aria-label="The launch desk’s direct line">
          <HalleyCall halley={halley} deskMode={mode} liveBusy={liveBusy} onLiveChange={handleLineLive} onRingingChange={handleRinging}
            onUserSpoken={() => setAwaitingLine(true)}
            onAgentSpoken={() => setAwaitingLine(false)} />
          <ReceiverShell
            stage={receiverStage}
            label={reviewing ? 'REVIEW LAUNCH CURVE' : mode === 'live' ? 'LAUNCH DESK / WALLET SIGNS' : 'PAPER LAUNCH / NO MINT'}
            reviewing={reviewing}
            brokerName="Halley"
            lineTargetId="halley-line"
            live={lineLive}
            hideCue={roomView}
            eager={roomView}
          />
          <HalleyPlate stage={viewed ? 'saved' : halley.state.stage} draft={draft} mode={mode} />
        </aside>
        {viewed ? (
          <HalleyRecordView record={viewed} onClose={halley.dismissRecord} onRemove={halley.removeRecord} />
        ) : (
        <section id="instruction" className={styles.ticket} aria-labelledby="halley-ticket-title" data-ticket-view="open" data-desk-open="true">
          <div className={styles.paperTop}>
            <span>METEORA LAUNCHES<small>DBC → DAMM V2</small></span>
            <span className={styles.paperNumber}>{stageLabel(halley.state.stage)}</span>
            <button
              type="button"
              className={styles.densityToggle}
              onClick={() => setDensity(density === 'full' ? 'brief' : 'full')}
              aria-pressed={density === 'full'}
              title="How much folded detail the desk opens by default"
            >
              Detail · {density === 'full' ? 'full' : 'brief'}
            </button>
          </div>
          <h1 id="halley-ticket-title">The launch desk.</h1>
          {/* Learning furniture is a pre-start surface: once the draft has
              intent, the orientation recedes into its fold (canon rule 6). */}
          <details id="halley-what-launch" className={styles.productDetails}>
            <summary>What a launch is, and what it is not</summary>
            {productLine}
            <p>
              A launch creates a new tracker token on a Meteora DBC curve anchored
              to an equity’s Pyth mark, quoted in USDC or an xStock. When the
              graduation line is reached the pool migrates to DAMM v2. The token
              is an exposure instrument — Backed issues the underlying xStocks;
              the house is venue, never issuer.
            </p>
          </details>

          <div className={styles.ticketSurface}>
            {/* The path is a decision; once made and the draft begun, it
                rests as one line with a quiet way back. */}
            {started ? (
              <details className={styles.assumptionsFold}>
                <summary>{mode === 'live' ? 'Creating a real token' : 'Exploring on paper'} · change path</summary>
                {pathChooser}
                {pathHint}
              </details>
            ) : pathChooser}
            {liveStatus !== 'enabled' && (
              <p className={plate.hint} role="status">
                {liveStatus === 'checking'
                  ? 'Checking whether the live launch path is open on this deployment…'
                  : liveStatus === 'disabled'
                    ? 'The live launch path is not open on this deployment — paper stays available.'
                    : 'The live launch check did not answer — paper stays available.'}
                {callActive
                  ? modeChosen === 'live'
                    ? ' The live path closed — the call keeps its rung guidance; end and re-ring for the updated path.'
                    : ' The current call keeps the mode it rang with; end it to take a different path.'
                  : ''}
                {' '}
                {liveStatus === 'unavailable' && (
                  <button
                    type="button"
                    className={styles.secondary}
                    onClick={() => { setLiveStatus('checking'); setStatusRetry(n => n + 1); }}
                  >
                    Check again
                  </button>
                )}
              </p>
            )}
            {halley.state.stage === 'review' && estimate ? (
              <div aria-live="polite">
                <h2 id="halley-review-heading" className={plate.reviewTitle} tabIndex={-1}>
                  {estimate.intent.symbol} opens at {money(estimate.openingPriceQuote)} {estimate.intent.quoteSymbol}
                </h2>
                <LaunchCurve path={estimate.path} restingQuote={restingQuote} />
                <EvidencePanel
                  titleId="halley-curve"
                  eyebrow="LAUNCH CURVE"
                  title="Projected path"
                  status="ready"
                  body={(
                    <>
                      <EvidenceRow
                        label="Anchor"
                        value={estimate.anchor ? `${estimate.anchor.symbol} at $${money(estimate.anchor.equityUsd)}` : 'Unanchored — opens at 1.0'}
                        source={estimate.anchor
                          ? estimate.anchor.source === 'onchain'
                            ? `onchain mark · ${estimate.anchor.status}`
                            : `Pyth Pro · ${estimate.anchor.status}`
                          : 'no equity mark'}
                      />
                      {estimate.anchor?.restingEquity && (
                        <EvidenceRow
                          label="Equity ref"
                          value={`$${money(estimate.anchor.restingEquity.equityUsd)} · resting`}
                          source={estimate.anchor.restingEquity.differenceBps ? `onchain gap ${estimate.anchor.restingEquity.differenceBps} bps` : 'equity tape closed'}
                        />
                      )}
                      {estimate.anchor?.pairRatio && estimate.anchor.quoteEquityUsd && (
                        <EvidenceRow label="Pair ratio" value={`${money(estimate.anchor.pairRatio)} ${estimate.intent.quoteSymbol}`} source={`$${money(estimate.anchor.equityUsd)} / $${money(estimate.anchor.quoteEquityUsd)}`} />
                      )}
                      <EvidenceRow label="Opens" value={`${money(estimate.openingPriceQuote)} ${estimate.intent.quoteSymbol}`} source="curve start" />
                      <EvidenceRow label="Graduates" value={`${money(estimate.graduationPriceQuote)} ${estimate.intent.quoteSymbol}`} source={`${estimate.intent.graduationQuote} ${estimate.intent.quoteSymbol} collected`} />
                      <EvidenceRow label="Migration" value="DAMM v2 · 10% locked" source={`fees ${estimate.tradingFeeBps}bps trade / ${estimate.migrationFeeBps}bps migrate`} />
                    </>
                  )}
                  about={<AssumptionNote estimate={estimate} />}
                />
                <div className={styles.slipActions}>
                  {!expired ? (
                    mode === 'live' ? (
                      <a href="#halley-live" className={styles.primary}>
                        Continue to wallet review<span aria-hidden="true"> · {secondsLeft}s</span>
                      </a>
                    ) : (
                      <button type="button" className={styles.primary} disabled={liveBusy} onClick={() => { halley.file(); }}>
                        File a paper launch<span aria-hidden="true"> · {secondsLeft}s</span>
                      </button>
                    )
                  ) : (
                    <button type="button" className={styles.primary} disabled={liveBusy} onClick={halley.estimate}>
                      Fresh estimate<span aria-hidden="true"> ↻</span>
                    </button>
                  )}
                  <button type="button" className={styles.secondary} disabled={liveBusy} onClick={halley.revise}>Adjust the slip</button>
                  <button type="button" className={styles.secondary} disabled={liveBusy} onClick={startOver}>Discard</button>
                  {liveBusy && <p className={styles.notice} role="status">The wallet ceremony is in motion — the slip waits until it settles.</p>}
                </div>
                {expired && <p className={styles.notice} role="status">This estimate has lapsed — the figures above are its last reading.</p>}
              </div>
            ) : halley.state.stage === 'saved' && estimate ? (
              <div aria-live="polite" className={plate.filed}>
                {/* One comet across the slip, once per filing — keyed so a
                    re-render never replays it; absent under reduced motion. */}
                <HalleyLaunchCelebration key={estimate.id} symbol={estimate.intent.symbol} />
                <h2>Filed.</h2>
                <p className={styles.notice}>A paper launch intent — no mint was created, nothing settled.</p>
                {filedRecord ? (
                  <>
                    <HalleyWatch record={filedRecord} />
                    <details className={styles.assumptionsFold}>
                      <summary>Share launch</summary>
                      <HalleyShareCard record={filedRecord} />
                    </details>
                  </>
                ) : (
                  <LaunchCurve path={estimate.path} restingQuote={restingQuote} />
                )}
                <p className={styles.crossDesk}>
                  <Link href="/?desk=jesse">Watch the anchor mark discover price on Jesse's tape →</Link>
                </p>
                <div className={styles.slipActions}>
                  <button type="button" className={styles.primary} disabled={liveBusy} onClick={startOver}>New instruction</button>
                </div>
              </div>
            ) : (
              <>
                {blank && filing?.deskId === 'halley' && (
                  <LastFilingLine filing={filing} className={styles.returnFiling} onOpen={() => { countRetrieval('halley', 'last_filing'); halley.openRecord(filing.recordId); }} />
                )}
                {/* The launch card is the default surface — blank and drafting
                    alike. The full slip is one tap away as Customise. */}
                {!showSlip && (
                  <HalleyLaunchCard
                    draft={draft}
                    anchorMarkUsd={posture && posture.symbol === draft.anchorSymbol && posture.markUsd ? Number(posture.markUsd) : null}
                    busy={halley.state.stage === 'estimating' || liveBusy}
                    canDraw={complete && halley.state.stage === 'draft'}
                    primaryLabel={halley.state.stage === 'estimating' ? 'Drawing the curve…' : mode === 'live' ? 'Review your launch' : 'See your paper launch'}
                    onEdit={edit}
                    onDraw={halley.estimate}
                    onCustomise={() => setCustomising(true)}
                    voiceLines={RING_EXAMPLES.halley}
                    onSay={applyHearable}
                    heard={cardHeard}
                    awaiting={awaitingLine && lineLive}
                    anticipating={halley.inFlight}
                  />
                )}
                {/* Hearable confirmations must outlive the blank state — a
                    chip that fills the draft also unmounts this block's home. */}
                {chipNote && <p className={plate.hint} role="status">{chipNote}</p>}
                {showSlip && <>
                <button type="button" className={plate.handLink} onClick={() => setCustomising(false)}>← Simple view</button>
                <div className={plate.slipStack} onClick={onFieldsClick}>
                  {!blank && (
                    <p className={plate.slipLine} title="Your launch in one line">
                      {slipLine}
                    </p>
                  )}
                  <details className={styles.handForm} ref={foldRef} id="halley-step-1" name="halley-slip">
                    <summary className={plate.stepSummary}><h3 className={plate.stageHeading}>Name the tracker</h3>{nameSummary ? <span>{nameSummary}</span> : <span>Start here</span>}</summary>
                  <label htmlFor="halley-name">Tracker name</label>
                  <div className={plate.control}>
                    <input
                      id="halley-name"
                      autoComplete="off"
                      value={draft.name ?? ''}
                      placeholder="e.g. Comet Tracker"
                      aria-describedby="halley-name-hint"
                      onChange={event => edit({ name: event.target.value || null })}
                      onKeyDown={onFieldEnter}
                    />
                    <details className={styles.assumptionsFold}><summary>What fits here?</summary><p id="halley-name-hint" className={plate.hint}>The token’s display name, 2–40 characters.</p></details>
                  </div>

                  <label htmlFor="halley-symbol">Symbol</label>
                  <div className={plate.control}>
                    <input
                      id="halley-symbol"
                      autoComplete="off"
                      value={draft.symbol ?? ''}
                      placeholder="e.g. COMET"
                      aria-describedby="halley-symbol-hint"
                      onChange={event => edit({ symbol: event.target.value.toUpperCase() || null })}
                      onKeyDown={onFieldEnter}
                    />
                    <details className={styles.assumptionsFold}><summary>What fits here?</summary><p id="halley-symbol-hint" className={plate.hint}>The ticker, 2–10 letters or digits.</p></details>
                  </div>

                  </details>
                  <details className={styles.handForm} ref={foldRef} id="halley-step-2" name="halley-slip">
                    <summary className={plate.stepSummary}><h3 className={plate.stageHeading}>Anchor the opening</h3>{anchorSummary ? <span>{anchorSummary}</span> : <span>Pick a mark</span>}</summary>
                  <span id="halley-anchor-label">Anchor equity</span>
                  <div className={plate.control}>
                  <div role="group" aria-labelledby="halley-anchor-label" aria-describedby="halley-anchor-hint" className={styles.amountChips}>
                    {SOLANA_INSTRUMENTS.map(i => i.underlyingSymbol).map(sym => (
                      <button key={sym} type="button"
                        aria-pressed={draft.anchorSymbol === sym}
                        className={styles.amountChip} data-active={draft.anchorSymbol === sym}
                        onClick={() => edit({ anchorSymbol: sym })}>{sym}</button>
                    ))}
                    <button type="button"
                      aria-pressed={draft.anchorSymbol === null}
                      className={styles.amountChip} data-active={draft.anchorSymbol === null}
                      onClick={() => edit({ anchorSymbol: null })}>None</button>
                  </div>

                    <details className={styles.assumptionsFold}><summary>How does anchoring work?</summary><p id="halley-anchor-hint" className={plate.hint}>An observed equity mark sets the opening price — while the tape sleeps, the live onchain mark anchors instead. None uses 1 quote unit; the estimate always discloses which mark it read. The anchor sets the starting reference — never a peg.</p></details>
                    {posture && posture.symbol === draft.anchorSymbol && (
                      <p className={plate.posturePill} role="status" data-testid="halley-anchor-posture" data-basis={posture.basis}>
                        {posture.basis === 'onchain' && posture.markUsd
                          ? `● Onchain ${posture.symbol}x $${money(posture.markUsd)}${posture.differenceBps ? ` · gap ${posture.differenceBps} bps` : ''}`
                          : posture.basis === 'pyth-pro' && posture.markUsd
                            ? `● Pyth live ${posture.symbol} $${money(posture.markUsd)}`
                            : '○ No mark — the estimate will say so'}
                      </p>
                    )}
                  </div>

                  <span id="halley-quote-label">Quote in</span>
                  <div role="group" aria-labelledby="halley-quote-label" className={styles.amountChips}>
                    {HALLEY_QUOTE_MINTS.map(q => (
                      <button key={q.symbol} type="button"
                        aria-pressed={draft.quoteSymbol === q.symbol}
                        className={styles.amountChip} data-active={draft.quoteSymbol === q.symbol}
                        onClick={() => edit({ quoteSymbol: q.symbol })}>{q.symbol}</button>
                    ))}
                  </div>
                  </details>
                  <details className={styles.handForm} ref={foldRef} id="halley-step-3" name="halley-slip">
                    <summary className={plate.stepSummary}><h3 className={plate.stageHeading}>Set the economics</h3><span>{draft.curve || draft.supply || draft.graduationQuote ? econSummary : 'Curve, supply, graduation'}</span></summary>
                  <span id="halley-size-label">Launch size</span>
                  <div className={plate.control}>
                    <div role="group" aria-labelledby="halley-size-label" className={styles.amountChips}>
                      {LAUNCH_SIZE_PRESETS.map(p => {
                        const spec = LAUNCH_SIZE_SPECS[p];
                        const isActive = activePreset === p;
                        return (
                          <button
                            key={p}
                            type="button"
                            aria-pressed={isActive}
                            className={styles.amountChip}
                            data-active={isActive}
                            title={spec.summary}
                            onClick={() => {
                              edit({
                                supply: spec.supply,
                                graduationQuote: spec.graduationQuote(draft.quoteSymbol),
                              });
                            }}
                          >
                            {spec.label}
                          </button>
                        );
                      })}
                    </div>
                    <p className={plate.hint}>
                      {activePreset === 'small' && 'Small: 100k supply, graduating at 50 USDC (~$50 collected).'}
                      {activePreset === 'standard' && `Standard: 1M supply, graduating at ${draft.quoteSymbol === 'USDC' ? '150 USDC' : '1 share'} (~$150–250 collected).`}
                      {activePreset === 'large' && 'Large: 1B supply, graduating at 5,000 USDC (~$5k collected).'}
                      {!activePreset && (draft.supply || draft.graduationQuote ? 'Custom figures active — adjust below.' : 'Choose a launch size or fine-tune below.')}
                    </p>
                  </div>

                  <details
                    id="halley-fine-tune"
                    className={`${styles.assumptionsFold} ${plate.fineTuneFold}`}
                    open={fineTuneOpen || density === 'full'}
                    onToggle={event => onFineTuneToggle(event.currentTarget.open)}
                  >
                    <summary className={plate.fineTuneSummary}>Fine-tune (curve, supply, graduation)</summary>
                    <span id="halley-curve-label">Curve</span>
                    <div className={plate.control}>
                    <div role="group" aria-labelledby="halley-curve-label" aria-describedby="halley-curve-hint" className={styles.amountChips}>
                      {LAUNCH_CURVE_PRESETS.map(c => (
                        <button key={c} type="button"
                          aria-pressed={(draft.curve ?? 'equity-pair') === c}
                          className={styles.amountChip} data-active={(draft.curve ?? 'equity-pair') === c}
                          title={CURVE_HINTS[c]}
                          onClick={() => edit({ curve: c })}>
                          <CurveGlyph preset={c} />
                          {c === 'equity-pair' ? 'equity pair' : c}
                        </button>
                      ))}
                    </div>

                      <details className={styles.assumptionsFold}><summary>About this curve</summary><p id="halley-curve-hint" className={plate.hint}>{curveHint}</p></details>
                    </div>

                    <label htmlFor="halley-supply">Supply</label>
                    <div className={plate.control}>
                    <input
                      id="halley-supply"
                      aria-describedby="halley-supply-hint"
                      inputMode="numeric"
                      autoComplete="off"
                      value={draft.supply ?? ''}
                      placeholder={`e.g. ${HOUSE_SUPPLY}`}
                      onChange={event => edit({ supply: event.target.value || null })}
                      onKeyDown={onFieldEnter}
                    />

                      <details className={styles.assumptionsFold}><summary>What fits here?</summary><p id="halley-supply-hint" className={plate.hint}>Total tracker tokens in the projection — an economic term of the token. Enter a positive whole number. House default: a million.</p></details>
                    </div>

                    <label htmlFor="halley-grad">Graduation line ({draft.quoteSymbol ?? 'quote'})</label>
                    <div className={plate.control}>
                    <input
                      id="halley-grad"
                      aria-describedby="halley-grad-hint"
                      inputMode="decimal"
                      autoComplete="off"
                      value={draft.graduationQuote ?? ''}
                      placeholder={`e.g. ${houseGraduation(draft.quoteSymbol) ?? '150'}`}
                      onChange={event => edit({ graduationQuote: event.target.value || null })}
                      onKeyDown={onFieldEnter}
                    />
                      <details className={styles.assumptionsFold}><summary>What is this?</summary><p id="halley-grad-hint" className={plate.hint}>The quote-asset threshold used to project migration to DAMM v2 — an economic term, not a promise. This does not launch a pool. House default: 150 USDC, or one share of an xStock — roughly $150–250 collected.</p></details>
                    </div>
                  </details>
                  </details>
                </div>
                </>}
                {halley.state.notice && <p className={styles.notice} role="alert">{halley.state.notice}</p>}
                {(halley.state.noticeCode === 'anchor_stale' || halley.state.noticeCode === 'anchor_unavailable') && (
                  <button
                    type="button"
                    className={styles.secondary}
                    disabled={halley.state.stage === 'estimating' || liveBusy}
                    onClick={halley.estimateUnanchored}
                  >
                    Drop the anchor — redraw unanchored
                  </button>
                )}
                {halley.storageError && <p className={styles.notice} role="alert">{halley.storageError}</p>}
                {showSlip && <div className={plate.stickyCta}>
                <div className={styles.slipActions}>
                  <button
                    type="button"
                    className={styles.primary}
                    disabled={halley.state.stage === 'estimating' || !complete || liveBusy}
                    aria-describedby={!complete ? 'halley-needed' : undefined}
                    onClick={halley.estimate}
                  >
                    {halley.state.stage === 'estimating' ? 'Drawing the curve…' : mode === 'live' ? 'Review projected launch' : 'See paper projection'}
                    {!complete && !blank && halley.state.stage === 'draft' && <span aria-hidden="true"> · {missing.length} left</span>}
                  </button>
                </div>
                </div>}
                {!complete && !blank && <p id="halley-needed" className={plate.needed}>Still needed: {missing.map((field, i) => (
                  <span key={field}>{i > 0 && ', '}<button type="button" className={plate.neededLink} onClick={() => jumpToId(fieldIdForMissing(field), true)}>{field}</button></span>
                ))}.</p>}
                {/* The wallet comes after review — so once work has begun its
                    note sits under the one primary action, not above it. */}
                {started && preflight}
              </>
            )}
          </div>

          {liveIntent && liveWasEnabled && !viewed && reviewIntent && (
            <HalleyLiveLaunch
              intent={reviewIntent}
              revision={reviewIntent ? estimate?.quotedAt ?? 0 : 0}
              stale={halley.state.stage === 'review' && expired}
              closed={liveStatus !== 'enabled'}
              onRefreshEstimate={halley.estimate}
              onBusyChange={setLiveBusy}
            />
          )}
          {halley.records.length > 0 && (
            <details className={styles.aboutHetty}>
              <summary>Filed paper ({halley.records.length})</summary>
              <div className={styles.popoverPanel}>
                <ul className={styles.ledgerLines}>
                  {halley.records.map(record => {
                    /* The ledger says which basis the record was filed
                       under — the mark's provenance stays legible. */
                    const anchor = record.estimate.anchor;
                    const basis = !anchor || anchor.status !== 'observed'
                      ? 'unanchored'
                      : anchor.source === 'onchain' ? 'onchain mark' : 'Pyth mark';
                    return (
                      <li key={record.id}>
                        <button type="button" onClick={() => halley.openRecord(record.id)}>
                          <strong>{recordLine(record)}</strong>
                          <span>{new Date(record.createdAt).toLocaleDateString()} · {basis}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </details>
          )}
          <p className={styles.paperFoot}>LAUNCH SLIP · TRACKER TOKENS ARE NOT STOCK OWNERSHIP · {mode === 'live' ? 'ONLY YOUR WALLET CAN CREATE A TOKEN' : 'PAPER BY DEFAULT'}</p>
        </section>
        )}
      </div>
    </div>
  );

  if (roomView) {
    return (
      <RoomPresentation
        desk={desk.activeDesk}
        stage={projection.stage}
        view={projection.view}
        presentation={presentationMode}
        onPresentation={changeView}
        onSwitchDesk={desk.switchDesk}
        onLeaveDesk={desk.leaveDesk}
        filedAt={filedAt}
      >
        {work}
      </RoomPresentation>
    );
  }
  return (
    <DeskRoom
      deskId="halley"
      activeDesk={desk.activeDesk}
      open={desk.open}
      lineLive={lineLive}
      deskStage={halley.state.stage}
      onSwitchDesk={desk.switchDesk}
      onLeaveDesk={desk.leaveDesk}
      filedAt={filedAt}
    >
      {work}
    </DeskRoom>
  );
}
