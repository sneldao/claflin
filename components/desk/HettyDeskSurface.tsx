'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { useTradingDesk } from '@/lib/trading/useTradingDesk';
import { useDeskAuth } from '@/components/auth/AuthProvider';
import { usePaperSync } from '@/lib/trading/usePaperSync';
import { useLiveJournal } from '@/lib/trading/useLiveJournal';
import { useReferenceMarks } from '@/lib/trading/useReferenceMarks';
import { deskNoteOfTheDay } from '@/lib/desk-notes';
import { brokerTake } from '@/lib/desk/broker-take';
import { useMarketClock } from '@/lib/use-market-clock';
import { getBrokerMethod, PRACTICE_RETURN_PARAM, PRACTICE_RETURN_VALUE } from '@/lib/education';
import { EducationTopicTrigger } from './EducationTopic';
import { appliedTicketLine, deskNoteEducationTopic } from '@/lib/trading/voice-tools';
import { DESK_INSTRUMENTS, resolveDeskAlias } from '@/lib/trading/catalog';
import { LIVE_EXECUTION_ENABLED } from '@/lib/trading/domain';
import { rememberSlipDedication } from '@/lib/trading/desk-slips';
import { signalLine } from '@/lib/trading/line-signal';
import { LINE_FOOT, MARKET_LABELS, MODE_HINTS } from '@/lib/desk/ui-copy';
import { HETTY_HEARABLES, HETTY_TRY_LINE, resolveHettyHearable } from '@/lib/desk/hetty-hearables';
import { ModeStamp } from './ModeStamp';
import type { DeskMark } from '@/lib/trading/marks-shared';
import type { HouseDeskId } from '@/lib/house';
import type { DeskPresentation } from '@/lib/desk-presentation';
import { useDeskPresentation } from '@/lib/desk/use-desk-presentation';
import { useLineHotkey } from '@/lib/desk/use-line-hotkey';
import { scrollToDeskTarget } from '@/lib/desk/scroll-to';
import { carriedIntentNote } from '@/lib/desk/carried-note';
import { projectHettyToRoom } from '@/lib/room-view-projection';
import { useSceneDriveOverlay } from './HouseScene';
import { ScenePremiumPanel } from './SceneDriveOverlays';
import { DeskAudience } from './DeskAudience';
import { TradeTicket } from './TradeTicket';
import { PaperLedger } from './PaperLedger';
import { DeskBoard } from './DeskBoard';
import { TickerTape } from './TickerTape';
import { BlotterHearables } from './BlotterHearables';
import { LastFilingLine } from './LastFilingLine';
import { useLatestFiling } from '@/lib/trading/useLatestFiling';
import { RoomTape } from './RoomTape';
import { parseDictatedTradeIntent } from '@/lib/trading/dictation-parser';
import type { ParsedDictation } from '@/lib/dictation/useDictation';
import {
  carriedMarks,
  entryInstructionMarks,
  handMarks,
  mergeProvenance,
  provenanceFromFields,
  spansInVerbatim,
  type SlipProvenance,
} from '@/lib/desk/slip-provenance';
import { offeringForId } from '@/lib/desk/offerings';
import { trackSuperseded, type SupersededSlip } from '@/lib/desk/superseded';
import { HETTY_VOCAB, slipOneLine } from '@/lib/desk/written-slip';
import type { TradeIntent } from '@/lib/trading/domain';
import { RoomCommandBar } from './RoomCommandBar';
import { ReceiverShell } from './ReceiverShell';
import { DeskObjects, TapeMachine } from './BrokerageRoom';
import { DeskRoom } from './DeskRoom';
import { ReelDoor } from './ReelDoor';
import styles from './WorkingDesk.module.css';
import ticker from "./DeskTicker.module.css";
import { countRetrieval } from '@/lib/funnel/client';

const NO_MARKS: DeskMark[] = [];

const RoomPresentation = dynamic(
  () => import('./RoomPresentation').then(m => m.RoomPresentation),
  { ssr: false },
);

function HettyDoorShell() {
  return (
    <section id="hetty" className={styles.call} aria-labelledby="call-title" aria-busy="true">
      <div className={styles.brokerPlate}>
        <h2 id="call-title">Hetty Green <small>The Witch of Wall Street · AI broker on Base</small></h2>
        <span className={styles.callLine}>DIRECT LINE</span>
      </div>
      <div className={styles.callActions}><button type="button" className={styles.callButton} disabled>Preparing the line…</button></div>
      <p className={styles.callFoot}>{LINE_FOOT}</p>
    </section>
  );
}

const HettyCall = dynamic(() => import('./HettyCall').then(m => m.HettyCall), { ssr: false, loading: HettyDoorShell });

function DeskNoteLine({ deskId, muted }: { deskId: HouseDeskId; muted?: boolean }) {
  const note = deskNoteOfTheDay(deskId);
  const topic = deskNoteEducationTopic(deskId);
  return (
    <p className={styles.deskNote} data-muted={muted ? 'true' : 'false'}>
      {note.term && <span className={styles.deskNoteTerm}>A word of the house — </span>}
      {note.text}
      {note.attribution && <span className={styles.deskNoteSource}> — {note.attribution}</span>}
      {topic && !muted && (
        <>
          {' '}
          <EducationTopicTrigger topic={topic} label="Read the house explanation" className={styles.deskNoteExplain} />
        </>
      )}
    </p>
  );
}

type Desk = ReturnType<typeof useTradingDesk>;

export function HettyDeskSurface({ desk }: { desk: Desk }) {
  const auth = useDeskAuth();
  const filing = useLatestFiling();
  const { importAnonymousRecords, anonymousCount, importStatus } = usePaperSync(desk);
  const liveJournal = useLiveJournal(desk.deskId);
  const [hettyLive, setHettyLive] = useState(false);
  const [spoken, setSpoken] = useState<string | null>(null);
  /* A tap that asks instead of instructing answers beside the blotter —
     the slip stays blank until a line puts work on it. */
  const [heardNote, setHeardNote] = useState<string | null>(null);
  const [methodOpen, setMethodOpen] = useState(false);
  const [hettySaid, setHettySaid] = useState<string | null>(null);
  const [practiceReturn, setPracticeReturn] = useState(false);
  const [presentation, setPresentation] = useState<DeskPresentation>('compact');
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get(PRACTICE_RETURN_PARAM) !== PRACTICE_RETURN_VALUE) return;
    setPracticeReturn(true);
    params.delete(PRACTICE_RETURN_PARAM);
    const next = `${window.location.pathname}${params.toString() ? `?${params}` : ''}${window.location.hash || '#instruction'}`;
    window.history.replaceState({}, '', next);
  }, []);
  const handleLiveChange = useCallback((live: boolean) => { setHettyLive(live); if (!live) { setSpoken(null); setHettySaid(null); } }, []);
  const [liveMode, setLiveMode] = useState(false);
  useEffect(() => { if (!desk.open) setHettyLive(false); }, [desk.open]);
  const handleUserSpoken = useCallback((text: string) => {
    setSpoken(text);
    setEntryWords(null);
    rememberSlipDedication('user', text);
  }, []);
  const handleAgentSpoken = useCallback((text: string) => {
    setHettySaid(text);
    rememberSlipDedication('agent', text);
  }, []);
  const marks = useReferenceMarks(desk.deskId);
  const overlay = useSceneDriveOverlay();
  const clock = useMarketClock();
  /* Lamp channel: the shared scene warms while the tape is fresh. */
  const tapeAt = marks.result?.asOf ?? null;
  const tapeState = marks.failed || marks.stale ? 'stale' : tapeAt !== null ? 'fresh' : undefined;
  const take = brokerTake('hetty', marks.result?.marks ?? NO_MARKS, clock);
  const hettyMethod = getBrokerMethod('hetty');
  const foreground = desk.foreground;
  /* A receipt means a record just filed — the room's printer holds its chit. */
  const filedAt = foreground.kind === 'receipt'
    ? desk.records.find(record => record.id === foreground.recordId)?.createdAt ?? null
    : null;
  const [sharedLoaded, setSharedLoaded] = useState(false);
  const roomView = presentation === 'room';

  /* The slip's provenance: every written value can say where it came from.
     Marks are value-gated at render — a stale mark simply never shows. */
  const [slipProv, setSlipProv] = useState<SlipProvenance>({});
  const [superseded, setSuperseded] = useState<SupersededSlip[]>([]);
  const [entryWords, setEntryWords] = useState<string | null>(null);
  const prevSlipRef = useRef<{ quote: typeof desk.state.quote; stage: string }>({ quote: desk.state.quote, stage: desk.state.stage });
  const draftFieldsEmpty = !desk.state.draft.instrumentId && !desk.state.draft.amount;

  const entryGenConsumed = useRef(-1);
  useEffect(() => {
    const gen = desk.entryGen;
    if (entryGenConsumed.current === gen) return;
    entryGenConsumed.current = gen;
    const intent = desk.entryIntent;
    const instruction = intent?.instruction;
    if (desk.entryRecordId) return;
    setEntryWords(instruction && instruction.source !== 'spoken' ? instruction.text : null);
    if (instruction?.source === 'spoken') setSpoken(instruction.text);
    else if (instruction) setSpoken(null);
    if (!instruction) return;
    const instrumentId = desk.entryOfferingId
      ? offeringForId(desk.entryOfferingId)?.instrumentId ?? null
      : null;
    setSlipProv(prev => mergeProvenance(prev, entryInstructionMarks(intent, instrumentId)));
  }, [desk.entryGen, desk.entryIntent, desk.entryOfferingId, desk.entryRecordId]);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('intent');
    if (!raw) return;
    /* Consume only the shared-instruction params — ?desk=/?view= stay honest. */
    const url = new URL(window.location.href);
    for (const key of ['intent', 'side', 'amount']) url.searchParams.delete(key);
    window.history.replaceState(null, '', url.toString());
    const instrument = resolveDeskAlias(raw);
    if (!desk.open || !instrument?.quoteSupported) return;
    const side = params.get('side') === 'sell' ? 'sell' : 'buy';
    const amount = (params.get('amount') ?? '').trim();
    const cleanAmount = /^(0|[1-9]\d*)(\.\d+)?$/.test(amount) ? amount : '';
    desk.edit(side === 'sell'
      ? { instrumentId: instrument.id, side: 'sell', unit: 'token', amount: cleanAmount }
      : { instrumentId: instrument.id, side: 'buy', unit: 'USDC', amount: cleanAmount });
    setSlipProv(carriedMarks({
      instrumentId: instrument.id,
      side,
      amount: cleanAmount || undefined,
    }));
    setSharedLoaded(true);
    scrollToDeskTarget('instruction');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  /* eslint-enable react-hooks/set-state-in-effect */

  /* A fully blank slip carries no provenance — nothing to explain. Hetty's
     side always has a default, so empty means no instrument and no amount. */
  useEffect(() => {
    if (desk.state.stage === 'draft' && draftFieldsEmpty) {
      setSlipProv({});
      setEntryWords(null);
    }
  }, [desk.state.stage, draftFieldsEmpty]);

  /* Superseded prices stay struck through on the same slip. */
  useEffect(() => {
    const before = prevSlipRef.current;
    prevSlipRef.current = { quote: desk.state.quote, stage: desk.state.stage };
    setSuperseded(prev => trackSuperseded(prev, {
      quoteId: before.quote?.id ?? null,
      line: before.quote ? slipOneLine(before.quote, HETTY_VOCAB) : null,
      stage: before.stage,
    }, {
      quoteId: desk.state.quote?.id ?? null,
      stage: desk.state.stage,
      draftEmpty: desk.state.stage === 'draft' && draftFieldsEmpty,
    }, Date.now()));
  }, [desk.state.quote, desk.state.stage, draftFieldsEmpty]);

  const mergeSlipProv = useCallback((next: SlipProvenance) => {
    setSlipProv(prev => mergeProvenance(prev, next));
  }, []);

  /* Dictation: the parser's literal spans say which words wrote which field. */
  const recordDictated = useCallback((parsed: ParsedDictation, transcript: string, priorDraft: TradeIntent) => {
    /* A cleaned-up rewrite may contain words the client never said — "said"
       only counts when the span occurs in the verbatim transcript. */
    const verbatim = parsed.cleanedUp ? parsed.verbatimTranscript : null;
    mergeSlipProv(provenanceFromFields({
      phrase: parsed.verbatimTranscript || transcript,
      values: {
        instrument: parsed.intent.instrumentId ?? priorDraft.instrumentId ?? null,
        side: parsed.intent.side ?? priorDraft.side ?? null,
        amount: (parsed.intent.amount ?? '') || null,
      },
      spans: verbatim ? spansInVerbatim(parsed.spans, verbatim) : parsed.spans,
      prior: {
        instrument: priorDraft.instrumentId ?? null,
        side: priorDraft.side ?? null,
        amount: priorDraft.amount || null,
      },
    }));
    setEntryWords(null);
  }, [mergeSlipProv]);

  /* Hand edits mark only the field the client actually touched. Hetty's
     draft stores '' where the slip grammar may send null. */
  const applySlipPartial = (partial: { instrumentId?: string | null; side?: 'buy' | 'sell' | null; amount?: string | null; unit?: string | null }): TradeIntent => {
    const merged = { ...desk.state.draft, ...partial };
    const side = merged.side ?? desk.state.draft.side ?? 'buy';
    return {
      instrumentId: merged.instrumentId ?? '',
      side,
      amount: merged.amount ?? '',
      unit: merged.unit ?? (side === 'sell' ? 'token' : 'USDC'),
    } as TradeIntent;
  };
  const handEdit = useCallback((partial: { instrumentId?: string | null; side?: 'buy' | 'sell' | null; amount?: string | null; unit?: string | null }, field: 'instrument' | 'side' | 'amount' | 'units') => {
    desk.edit(applySlipPartial(partial), field);
    mergeSlipProv(handMarks(partial, field));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desk, mergeSlipProv]);

  /* An inline correction on a quoted slip re-prices like a fresh ask. */
  const requoteAfterEdit = useRef(false);
  useEffect(() => {
    if (!requoteAfterEdit.current) return;
    if (desk.state.stage !== 'draft') return;
    requoteAfterEdit.current = false;
    void desk.requestQuote();
  }, [desk]);
  const slipEdit = useCallback((partial: { instrumentId?: string | null; side?: 'buy' | 'sell' | null; amount?: string | null; unit?: string | null }, field: 'instrument' | 'side' | 'amount' | 'units') => {
    const next = applySlipPartial(partial);
    const complete = Boolean(next.instrumentId && next.side && next.amount);
    if (desk.state.quote && complete) requoteAfterEdit.current = true;
    desk.edit(next, field);
    mergeSlipProv(handMarks(partial, field));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desk, mergeSlipProv]);

  useEffect(() => {
    if (foreground.kind === 'receipt' || foreground.kind === 'archive' || foreground.kind === 'missing') {
      setEntryWords(null);
    }
  }, [foreground.kind]);

  const prevForegroundRef = useRef(foreground.kind);
  useEffect(() => {
    const prev = prevForegroundRef.current;
    prevForegroundRef.current = foreground.kind;
    if (!hettyLive || foreground.kind !== 'quotation' || prev === 'quotation') return;
    scrollToDeskTarget('instruction');
  }, [hettyLive, foreground.kind]);

  /* ?record= rides the same URL contract as ?desk= — the conductor syncs
     the active session's record into the bar for every engine. */

  const carriedNote = carriedIntentNote(desk.entryIntent, desk.state.draft);
  const selected = DESK_INSTRUMENTS.find(s => s.id === (foreground.instrumentId ?? ''));
  const reviewActive = foreground.kind === 'quotation' || foreground.kind === 'receipt' || foreground.kind === 'archive';
  const instrumentStage = hettyLive
    ? 'conversation'
    : reviewActive
      ? 'confirmation'
      : 'arrival';
  const instrumentLabel = hettyLive
    ? 'HETTY — ON THE LINE'
    : foreground.kind === 'missing'
      ? 'RECORD UNAVAILABLE'
      : foreground.kind === 'archive'
      ? 'FILED RECORD · READ ONLY'
      : selected
        ? `${selected.symbol.toUpperCase()} · ${foreground.kind === 'pending' ? 'REQUESTING ESTIMATE' : foreground.kind === 'quotation' ? 'ESTIMATE ON THE SLIP' : 'PAPER TRADING / NO LIVE ORDERS'}`
        : 'PAPER TRADING / NO LIVE ORDERS';

  const loadInstrument = (instrumentId: string) => {
    if (desk.state.draft.side === 'sell') {
      desk.edit({ instrumentId, side: 'sell', unit: 'token', amount: '' }, 'instrument');
    } else {
      desk.edit({ instrumentId, side: 'buy', unit: 'USDC', amount: '' }, 'instrument');
    }
    mergeSlipProv(handMarks({ instrumentId }, 'instrument'));
    scrollToDeskTarget('instruction', { focusId: 'amount' });
  };

  const sayToDesk = useCallback((phrase: string) => {
    const call = resolveHettyHearable(phrase, marks.result?.marks ?? NO_MARKS, clock);
    if (call.action === 'trade') {
      setHeardNote(null);
      const apple = resolveDeskAlias('apple');
      if (apple?.quoteSupported) {
        const prior = desk.state.draft;
        desk.edit({ instrumentId: apple.id, side: 'buy', unit: 'USDC', amount: '25' }, 'side');
        /* The blotter's own words wrote the slip — mark what was said. */
        const parsed = parseDictatedTradeIntent(phrase);
        mergeSlipProv(provenanceFromFields({
          phrase,
          values: { instrument: apple.id, side: 'buy', amount: '25' },
          spans: parsed.spans,
          prior: { instrument: prior.instrumentId ?? null, side: prior.side ?? null, amount: prior.amount || null },
          source: 'picked',
        }));
        setEntryWords(phrase);
        setSpoken(null);
        scrollToDeskTarget('instruction');
        return;
      }
    }
    if (call.action === 'tape') {
      /* A question, not an instruction — answer beside the blotter and
         leave the slip blank. */
      setSpoken(null);
      setHeardNote(call.note);
      return;
    }
    if (call.action === 'method') {
      setSpoken(null);
      setHeardNote(null);
      setMethodOpen(true);
      scrollToDeskTarget('hetty-method');
      return;
    }
    /* Typed lines arrive on this same path — a trade-like sentence drafts
       through the dictation grammar instead of lifting the receiver. */
    const reparsed = parseDictatedTradeIntent(phrase);
    if (reparsed.intent?.instrumentId) {
      const prior = desk.state.draft;
      const side = reparsed.intent.side ?? prior.side ?? 'buy';
      const amount = reparsed.intent.amount || prior.amount || '';
      if (side === 'sell') {
        desk.edit({ instrumentId: reparsed.intent.instrumentId, side, unit: 'token', amount }, 'instrument');
      } else {
        desk.edit({ instrumentId: reparsed.intent.instrumentId, side: 'buy', unit: 'USDC', amount }, 'instrument');
      }
      mergeSlipProv(provenanceFromFields({
        phrase,
        values: { instrument: reparsed.intent.instrumentId, side, amount: amount || null },
        spans: reparsed.spans,
        prior: { instrument: prior.instrumentId ?? null, side: prior.side ?? null, amount: prior.amount || null },
        source: 'picked',
      }));
      setHeardNote(null);
      setEntryWords(phrase);
      setSpoken(null);
      scrollToDeskTarget('instruction');
      return;
    }
    if (phrase.trim() !== HETTY_TRY_LINE) {
      setSpoken(null);
      setHeardNote('I didn’t catch a supported instruction. Try “buy $25 of Apple”.');
    }
    signalLine();
  }, [desk, clock, marks.result, handleUserSpoken, mergeSlipProv]);

  useLineHotkey();

  const applyPresentation = useDeskPresentation('hetty', setPresentation);
  const setMode = useCallback((mode: DeskPresentation) => {
    applyPresentation(mode);
  }, [applyPresentation]);

  const roomProjection = useMemo(() => projectHettyToRoom({
    stage: desk.state.stage,
    foregroundKind: foreground.kind,
    reviewing: reviewActive,
  }), [desk.state.stage, foreground.kind, reviewActive]);

  const draftEmpty = desk.state.stage === 'draft'
    && !desk.state.draft.instrumentId
    && !desk.state.draft.amount;
  /* Room: the line owns attention whenever the slip is not under review. */
  const lineLed = roomView && !reviewActive && foreground.kind !== 'missing';
  /* A restored name is not an instruction. Hetty's side has a default, so
     the slip stays blank until this visit speaks, taps, or sets an amount. */
  const instructionStarted = Boolean(spoken)
    || Object.keys(slipProv).length > 0
    || Boolean(desk.state.draft.amount);
  const blankSlip = lineLed && !hettyLive && !instructionStarted;
  const slipLed = roomView && reviewActive;

  const work = (
    <>
      <DeskAudience />
      <ModeStamp
        live={liveMode}
        presentation={presentation}
        hint={liveMode ? MODE_HINTS.hettyLive : MODE_HINTS.hettyPaper}
        market={MARKET_LABELS.hetty}
      >
        {liveMode && (
          <span>{auth.walletAddress ? `Wallet ${auth.walletAddress.slice(0, 6)}…${auth.walletAddress.slice(-4)}` : 'Link a wallet to trade live.'}</span>
        )}
        {sharedLoaded && <span role="status">Shared instruction loaded.</span>}
        {practiceReturn && <span role="status">Back from practice.</span>}
        {!roomView && (
          <div className={styles.presentationToggle} role="group" aria-label="Desk presentation">
            <button type="button" className={styles.presentationButton} data-room-opt aria-pressed={false} onClick={() => setMode('room')}>Room</button>
            <button type="button" className={styles.presentationButton} aria-pressed={true} onClick={() => setMode('compact')}>Compact</button>
          </div>
        )}
      </ModeStamp>
      {roomView && !reviewActive && (
        <RoomTape
          marks={marks.result?.marks ?? NO_MARKS}
          stale={marks.stale}
          failed={marks.failed}
          asOf={marks.result?.asOf}
          clock={clock}
          take={take}
          brokerName="Hetty"
          priceLabel="Chainlink reference"
          missingSecondLeg={null}
          onSelect={id => {
            loadInstrument(id);
            scrollToDeskTarget('instruction');
          }}
        />
      )}
      {!roomView && draftEmpty && (
        <div className={styles.introduction} id="introduction">
          <p className={styles.eyebrow}>THE OFFICE ABOVE THE PIT</p>
          <h1>The desk <span>hears you.</span></h1>
          <p>Say the trade. Hetty writes the slip.</p>
          {/* Compact keeps the same typed door as the room — chips are the
              fast path, never the only path for a mic-denied caller. */}
          <RoomCommandBar label="Tell Hetty — the same desk answers" placeholder="e.g. buy $25 of Apple" onSubmit={sayToDesk} />
          <BlotterHearables lines={HETTY_HEARABLES} onSay={sayToDesk} />
        </div>
      )}
      <div
        className={styles.grid}
        data-review={reviewActive ? 'true' : 'false'}
        data-ledger="true"
        data-foreground={foreground.kind}
        data-live={hettyLive ? 'true' : 'false'}
        data-presentation={presentation}
        data-line-first={lineLed ? 'true' : undefined}
        data-slip-led={slipLed ? 'true' : undefined}
      >
        {!roomView && (
          <>
            <div className={styles.deskSurface} aria-hidden="true"><span>CLAFLIN &amp; CO.</span></div>
            <DeskObjects />
          </>
        )}
        <aside className={styles.support} aria-label="Hetty’s direct line">
          <HettyCall desk={desk} liveMode={liveMode} take={roomView ? null : take} compactPlate={roomView} onLiveChange={handleLiveChange} onUserSpoken={handleUserSpoken} onAgentSpoken={handleAgentSpoken} onLineApplied={mergeSlipProv} />
          {blankSlip && filing?.deskId === 'hetty' && (
            <LastFilingLine filing={filing} className={styles.returnFiling} onOpen={() => { countRetrieval('hetty', 'last_filing'); desk.openRecord(filing.recordId); }} />
          )}
          {!roomView && blankSlip && <BlotterHearables lines={HETTY_HEARABLES} onSay={sayToDesk} note={heardNote ? <p className={styles.callNote} role="status">{heardNote}</p> : null} />}
          {roomView && !reviewActive && (
            <div className={styles.typeInstead} data-open="true">
              <RoomCommandBar label="Tell Hetty — the same desk answers" placeholder="e.g. buy $25 of Apple" onSubmit={sayToDesk} />
              <BlotterHearables lines={HETTY_HEARABLES} onSay={sayToDesk} note={heardNote ? <p className={styles.callNote} role="status">{heardNote}</p> : null} />
            </div>
          )}
          <ReceiverShell
            stage={instrumentStage}
            label={instrumentLabel}
            reviewing={reviewActive}
            brokerName="Hetty"
            lineTargetId="hetty"
            live={hettyLive}
            eager={roomView}
          />
          <div className={styles.deskInscription}>
            <span>The tape runs all night.</span>
            <p>The house keeps the record.</p>
            <DeskNoteLine deskId={desk.deskId} muted={hettyLive} />
          </div>
          <details className={styles.aboutHetty} id="hetty-method" open={methodOpen} onToggle={event => setMethodOpen(event.currentTarget.open)}>
            <summary>About Hetty Green</summary>
            <div className={styles.popoverPanel}>
              <p>Hetty Green is an AI character inspired by the historical financier, not the person herself or a licensed human broker. She helps make a decision clear. She does not make it for you. {LIVE_EXECUTION_ENABLED ? 'She cannot sign or execute — the Execute button on your slip is yours alone.' : 'This release is paper-only; she cannot place a real order.'}</p>
              <p><strong>How she examines a question — {hettyMethod.lens}.</strong> Educational perspective only.</p>
              <ul>
                {hettyMethod.questions.map(question => <li key={question}>{question}</li>)}
              </ul>
              <p>{hettyMethod.boundary}</p>
            <ReelDoor deskId="hetty" />
            </div>
          </details>
        </aside>
        <TradeTicket
          desk={desk}
          liveMode={liveMode}
          onLiveModeChange={setLiveMode}
          spokenLine={spoken}
          hettyLine={hettyLive ? hettySaid : null}
          live={hettyLive}
          applied={hettyLive ? appliedTicketLine(desk.state, desk.foreground) : null}
          educationHandoff={practiceReturn}
          onLiveJournalChange={liveJournal.reload}
          carriedNote={carriedNote}
          blankSlip={blankSlip}
          /* The blank slip's one-tap door: the ghost example, word for word,
             through the same tap path the blotter uses. */
          onTryPaper={() => sayToDesk(HETTY_TRY_LINE)}
          roomView={roomView}
          provenance={slipProv}
          superseded={superseded}
          entryWords={entryWords}
          onHandEdit={handEdit}
          onSlipEdit={slipEdit}
          onDictated={recordDictated}
          brokerTake={take}
        />
        <PaperLedger desk={desk} liveEntries={liveJournal.entries} liveReady={liveJournal.ready} liveReconciling={liveJournal.reconciling} />
      </div>
      {!roomView && (
        <>
          <div className={ticker.tickerStation}>
            <TapeMachine />
            <TickerTape marks={marks.result?.marks ?? NO_MARKS} failed={marks.failed} stale={marks.stale} asOf={marks.result?.asOf} onSelect={loadInstrument} disabled={desk.state.stage === 'quoting'} />
          </div>
          <div id="on-desk"><DeskBoard desk={desk} marks={marks.result?.marks ?? NO_MARKS} stale={marks.stale} asOf={marks.result?.asOf} highlight={overlay.highlight} /></div>
        </>
      )}
      {roomView && overlay.premium && (
        <ScenePremiumPanel marks={marks.result?.marks ?? NO_MARKS} />
      )}
      {roomView && (
        <div id="on-desk" className={styles.roomViewBoard}>
          <DeskBoard desk={desk} marks={marks.result?.marks ?? NO_MARKS} stale={marks.stale} asOf={marks.result?.asOf} highlight={overlay.highlight} />
        </div>
      )}
    </>
  );

  if (roomView) {
    return (
      <RoomPresentation
        desk={desk.activeDesk}
        stage={roomProjection.stage}
        view={roomProjection.view}
        presentation={presentation}
        onPresentation={setMode}
        onSwitchDesk={desk.switchDesk}
        onLeaveDesk={desk.leaveDesk}
        showPaperImport
        anonymousCount={anonymousCount}
        importStatus={importStatus}
        onImportAnonymous={() => { void importAnonymousRecords(); }}
        tape={tapeState}
        tapeAt={tapeAt}
        filedAt={filedAt}
      >
        {work}
      </RoomPresentation>
    );
  }

  return (
    <DeskRoom
      deskId={desk.deskId}
      activeDesk={desk.activeDesk}
      open
      lineLive={hettyLive}
      deskStage={desk.state.stage}
      onSwitchDesk={desk.switchDesk}
      showPaperImport
      anonymousCount={anonymousCount}
      importStatus={importStatus}
      onImportAnonymous={() => { void importAnonymousRecords(); }}
      onLeaveDesk={desk.leaveDesk}
      tape={tapeState}
      tapeAt={tapeAt}
      filedAt={filedAt}
    >
      {work}
    </DeskRoom>
  );
}
