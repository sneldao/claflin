/**
 * House entry — foyer vs desk, `?desk=` deep links.
 *
 * OPEN_DESK_ID remains Hetty (Base document owner). A bare URL is the foyer.
 * `?desk=` opens that desk. A saved last desk does not replace the foyer.
 * Deep links may carry `?offering=` when the catalog declares the desk eligible.
 */
import { getHouseDesk, type HouseDeskId } from './house';
import { offeringCoversDesk, offeringForId } from './desk/offerings';
import { parseDictatedTradeIntent } from './trading/dictation-parser';
import { instructionIssue } from './trading/instruction-safety';

export const HOUSE_DESK_PREFERENCE_KEY = 'claflin.desk.v1.last';

export type HouseEntry =
  | { kind: 'foyer' }
  | { kind: 'desk'; deskId: HouseDeskId; source: 'query' | 'preference'; offeringId: string | null; intent: EntryIntent | null; recordId: string | null };

/** The part of a foyer instruction that survives entry: side and amount. */
export type EntryIntent = {
  side: 'buy' | 'sell' | null;
  amount: string | null;
  instruction?: {
    text: string;
    source: 'spoken' | 'typed' | 'picked';
    spans?: { side?: string; amount?: string };
    issue?: string;
  };
};

const INTENT_AMOUNT_PATTERN = /^(0|[1-9]\d*)(\.\d+)?$/;

const ENTRY_INSTRUCTION_MAX = 1000;

/** Side and amount from a foyer sentence, when the dictation parser can read them. */
export function entryIntentFromInstruction(instruction: string): EntryIntent | null {
  const trimmed = instruction.trim();
  if (!trimmed) return null;
  const parsed = parseDictatedTradeIntent(trimmed);
  const side = parsed.intent.side === 'buy' || parsed.intent.side === 'sell' ? parsed.intent.side : null;
  const amount = parsed.intent.amount && INTENT_AMOUNT_PATTERN.test(parsed.intent.amount) ? parsed.intent.amount : null;
  return side || amount ? { side, amount } : null;
}

export function entryIntentWithInstruction(
  instruction: string,
  source: 'spoken' | 'typed' | 'picked',
): EntryIntent | null {
  const text = instruction.trim().slice(0, ENTRY_INSTRUCTION_MAX);
  if (!text) return null;
  const issue = instructionIssue(text);
  if (issue) {
    return {
      side: null,
      amount: null,
      instruction: { text, source, issue },
    };
  }
  const parsed = parseDictatedTradeIntent(text);
  const side = parsed.intent.side === 'buy' || parsed.intent.side === 'sell' ? parsed.intent.side : null;
  const amount = parsed.intent.amount && INTENT_AMOUNT_PATTERN.test(parsed.intent.amount) ? parsed.intent.amount : null;
  const spans: { side?: string; amount?: string } = {};
  if (side && parsed.spans?.side) spans.side = parsed.spans.side;
  if (amount && parsed.spans?.amount) spans.amount = parsed.spans.amount;
  return {
    side,
    amount,
    instruction: {
      text,
      source,
      ...(Object.keys(spans).length > 0 ? { spans } : {}),
      ...(parsed.issue ? { issue: parsed.issue } : {}),
    },
  };
}

/**
 * Parse `?side=&amount=` — the carried instruction encoded in a deep link.
 * Invalid or absent fields drop away; a wholly absent intent stays null.
 */
export function parseEntryIntent(
  sideRaw: string | null | undefined,
  amountRaw: string | null | undefined,
): EntryIntent | null {
  const side = sideRaw === 'buy' || sideRaw === 'sell' ? sideRaw : null;
  const amount = amountRaw && INTENT_AMOUNT_PATTERN.test(amountRaw.trim()) ? amountRaw.trim() : null;
  return side || amount ? { side, amount } : null;
}

const RECORD_ID_PATTERN = /^[\w-]{1,100}$/;

/**
 * Parse `?quote=` — the demo-link flag that prices a carried instruction on
 * arrival instead of leaving the slip filled but unpriced. Strict `1` only:
 * anything else (or nothing) keeps the ordinary fill-then-wait behavior, so
 * a mistyped link degrades to a prefilled slip, never a surprise network call.
 */
export function shouldPriceOnArrival(search: string | null | undefined): boolean {
  if (!search) return false;
  try {
    return new URLSearchParams(search).get('quote') === '1';
  } catch {
    return false;
  }
}

/** Parse `?record=` — a filed paper record's address on its desk. */
export function parseRecordQuery(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const id = raw.trim();
  return RECORD_ID_PATTERN.test(id) ? id : null;
}

/** Parse `?desk=` — only known house ids; open desks enter, planned visit closed rooms. */
export function parseDeskQuery(raw: string | null | undefined): HouseDeskId | null {
  if (!raw) return null;
  const id = raw.trim().toLowerCase();
  return getHouseDesk(id) ? (id as HouseDeskId) : null;
}

/**
 * Parse `?offering=` as catalog context for a desk entry. An offering is only
 * meaningful when the selected desk is one of its declared eligible desks.
 */
export function parseOfferingQuery(raw: string | null | undefined, deskId: HouseDeskId): string | null {
  if (!raw) return null;
  const offering = offeringForId(raw.trim());
  return offering && offeringCoversDesk(offering, deskId) ? offering.offeringId : null;
}

export function loadLastDesk(storage: Pick<Storage, 'getItem'>): HouseDeskId | null {
  try {
    const raw = storage.getItem(HOUSE_DESK_PREFERENCE_KEY);
    if (!raw) return null;
    return getHouseDesk(raw) ? (raw as HouseDeskId) : null;
  } catch {
    return null;
  }
}

export function saveLastDesk(storage: Pick<Storage, 'setItem'>, deskId: HouseDeskId): void {
  try {
    storage.setItem(HOUSE_DESK_PREFERENCE_KEY, deskId);
  } catch {
    /* preference is optional */
  }
}

/**
 * Resolve first paint. A desk query opens that desk. A bare visit is the foyer,
 * even when a last desk is saved. Return to a record is the filing line, not this.
 */
export function resolveHouseEntry(
  deskQuery: string | null | undefined,
  _storage: Pick<Storage, 'getItem'>,
  offeringQuery?: string | null,
  intent: EntryIntent | null = null,
  recordId: string | null = null,
): HouseEntry {
  const fromQuery = parseDeskQuery(deskQuery);
  if (fromQuery) {
    return {
      kind: 'desk',
      deskId: fromQuery,
      source: 'query',
      offeringId: parseOfferingQuery(offeringQuery, fromQuery),
      intent,
      recordId: parseRecordQuery(recordId),
    };
  }

  return { kind: 'foyer' };
}

type HistoryMode = 'replace' | 'push';

/** Strip desk deep-link params when the client steps back into the foyer. */
export function clearDeskQuery(historyMode: HistoryMode = 'replace'): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    for (const key of ['desk', 'offering', 'view', 'intent', 'side', 'amount', 'record', 'quote']) {
      url.searchParams.delete(key);
    }
    if (historyMode === 'push') window.history.pushState({}, '', url.toString());
    else window.history.replaceState({}, '', url.toString());
  } catch {
    /* URL sync is optional */
  }
}

/**
 * Keep the address bar honest. `push` only for foyer → desk arrivals so Back
 * steps out to the foyer; desk → desk switches stay `replace` (tabs, not places).
 */
export function syncDeskQuery(
  deskId: HouseDeskId,
  offeringId?: string | null,
  historyMode: HistoryMode = 'replace',
  intent?: EntryIntent | null,
  recordId?: string | null,
): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('desk', deskId);
    const offering = offeringId ? offeringForId(offeringId) : null;
    if (offering && offeringCoversDesk(offering, deskId)) {
      url.searchParams.set('offering', offering.offeringId);
    } else {
      url.searchParams.delete('offering');
    }
    /* `?intent=` (shared-instruction instrument) is left alone — the desk
       surface consumes it on mount. side/amount are ours to keep honest. */
    if (intent?.side) url.searchParams.set('side', intent.side);
    else url.searchParams.delete('side');
    if (intent?.amount) url.searchParams.set('amount', intent.amount);
    else url.searchParams.delete('amount');
    if (recordId) url.searchParams.set('record', recordId);
    else url.searchParams.delete('record');
    if (historyMode === 'push') window.history.pushState({}, '', url.toString());
    else window.history.replaceState({}, '', url.toString());
  } catch {
    /* URL sync is optional */
  }
}

/** Keep `?record=` honest while a record is open on the ticket — the only
   param that changes without a desk transition. */
export function syncRecordQuery(recordId: string | null, historyMode: HistoryMode = 'replace'): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (recordId) url.searchParams.set('record', recordId);
    else url.searchParams.delete('record');
    if (historyMode === 'push') window.history.pushState({}, '', url.toString());
    else window.history.replaceState({}, '', url.toString());
  } catch {
    /* URL sync is optional */
  }
}
