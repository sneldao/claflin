/**
 * The written slip's sentences — pure builders shared by every desk's slip
 * and their superseded lists. Buys read "Buy for your account · 100 USDC ·
 * of Apple (AAPLc)"; sells read "Sell for your account · 5 scaled units ·
 * of AAPLx". A quoted slip adds the venue's price as a clause, never a
 * promise. Each desk's own words (venue, units, chips) arrive through its
 * vocabulary — the buy-side spend unit included, so USDG desks read true.
 */

/** The desk's own words — venue name, spend and sell units, quick amounts, unit codes. */
export interface SlipVocabulary {
  venue: string;
  /** The buy-side spend unit phrase — 'USDC' on Jesse and Hetty, 'USDG' on Tennie. */
  buyUnit: string;
  /** The unit phrase on a sell sentence, e.g. 'scaled units' or 'GOOGLc tokens'. */
  sellUnit: (symbol: string) => string;
  buyChips: readonly string[];
  sellChips: readonly string[];
  /** The unit code written onto the draft when the side flips. */
  unitFor: (side: 'buy' | 'sell') => string;
}

export const JESSE_VOCAB: SlipVocabulary = {
  venue: 'Jupiter',
  buyUnit: 'USDC',
  sellUnit: () => 'scaled units',
  buyChips: ['25', '100', '250'],
  sellChips: ['1', '5', '10'],
  unitFor: side => (side === 'buy' ? 'USDC' : 'scaled-token'),
};

export const HETTY_VOCAB: SlipVocabulary = {
  venue: 'Aerodrome',
  buyUnit: 'USDC',
  sellUnit: symbol => `${symbol} tokens`,
  buyChips: ['10', '25', '100'],
  sellChips: ['1', '5', '10'],
  unitFor: side => (side === 'buy' ? 'USDC' : 'token'),
};

export const TENNIE_VOCAB: SlipVocabulary = {
  venue: 'Lighter',
  buyUnit: 'USDG',
  sellUnit: symbol => `${symbol} tokens`,
  buyChips: ['25', '100', '250'],
  sellChips: ['0.5', '1', '5'],
  unitFor: side => (side === 'buy' ? 'USDG' : 'token'),
};

/** The slip needs only these fields from any desk's draft. */
export interface SlipDraftLike {
  instrumentId: string | null;
  side: string | null;
  amount: string | null;
  unit?: string | null;
}

export interface SlipInstrumentLike {
  symbol: string;
  name: string;
}

export interface SlipQuoteLike {
  id: string;
  intent: { instrumentId: string; side: 'buy' | 'sell'; amount: string };
  inputSymbol: string;
  outputSymbol: string;
  outputAmount: string;
  expiresAt: number;
  assumptions?: string;
}

/** A draft is complete when all three values are on the slip. */
export function draftComplete(draft: SlipDraftLike): boolean {
  return Boolean(draft.instrumentId && draft.side && draft.amount);
}

/** Amounts after the word "about" — venue precision, rounded for reading.
 *  Raw estimates carry full route precision (0.071272169026253962981884);
 *  the slip says 0.071272. Two decimals past a hundred, five significant
 *  figures below, trailing zeros shed — inside the house's 4–6 figure band
 *  without churning already-blessed copy like 1.4123. */
export function formatSlipAmount(raw: string): string {
  const n = Number(raw);
  if (!Number.isFinite(n)) return raw;
  if (n === 0) return '0';
  const text = Math.abs(n) >= 100 ? n.toFixed(2) : n.toPrecision(5);
  return text.includes('.') ? text.replace(/\.?0+$/, '') : text;
}

export interface SlipSentence {
  /** 'Buy' | 'Sell' — the only word the side field writes. */
  sideWord: 'Buy' | 'Sell' | null;
  amount: string | null;
  /** The amount's unit phrase — 'USDC' on a buy, the vocab's sellUnit on a sell. */
  amountUnit: string | null;
  /** 'Name (SYMBOL)' for buys, 'SYMBOL' for sells. */
  instrumentLabel: string | null;
  /** The quoted-price clause, with the trailing period. */
  priceClause: string | null;
}

export function slipSentence(
  draft: SlipDraftLike,
  instrument: SlipInstrumentLike | null,
  quote: { outputAmount: string; outputSymbol: string } | null,
  vocab: SlipVocabulary,
): SlipSentence {
  const side = draft.side;
  const sideWord = side === 'buy' ? 'Buy' : side === 'sell' ? 'Sell' : null;
  const amountUnit = side === 'buy'
    ? vocab.buyUnit
    : side === 'sell'
      ? vocab.sellUnit(instrument?.symbol ?? 'Stock')
      : null;
  const instrumentLabel = instrument
    ? side === 'sell'
      ? instrument.symbol
      : `${instrument.name} (${instrument.symbol})`
    : null;
  const priceClause = quote
    ? side === 'sell'
      ? `about ${formatSlipAmount(quote.outputAmount)} ${quote.outputSymbol} back at ${vocab.venue}’s price just now.`
      : `about ${formatSlipAmount(quote.outputAmount)} ${quote.outputSymbol} at ${vocab.venue}’s price just now.`
    : null;
  return { sideWord, amount: draft.amount || null, amountUnit, instrumentLabel, priceClause };
}

/** One-line form for superseded entries and receipts, e.g.
 *  "Buy 100 USDC of AAPLx — about 0.4312 AAPLx". */
export function slipOneLine(quote: SlipQuoteLike, vocab: SlipVocabulary): string {
  const { intent } = quote;
  return intent.side === 'buy'
    ? `Buy ${intent.amount} ${vocab.buyUnit} of ${quote.outputSymbol} — about ${formatSlipAmount(quote.outputAmount)} ${quote.outputSymbol}`
    : `Sell ${intent.amount} ${vocab.sellUnit(quote.inputSymbol)} of ${quote.inputSymbol} — about ${formatSlipAmount(quote.outputAmount)} ${quote.outputSymbol}`;
}

/** Past-tense receipt copy — filed, never filled. */
export function filedLine(quote: SlipQuoteLike, symbol: string, vocab: SlipVocabulary): string {
  const amount = quote.intent.side === 'buy'
    ? `${quote.intent.amount} ${vocab.buyUnit}`
    : `${quote.intent.amount} ${vocab.sellUnit(symbol)}`;
  return `Filed on paper: ${quote.intent.side} ${amount} of ${symbol} — ${vocab.venue} estimated about ${formatSlipAmount(quote.outputAmount)} ${quote.outputSymbol}. Nothing moved.`;
}

/** One validity rule for both desks: open, then a closing freeze in the last
 *  seconds, then lapsed. Filing is only allowed while open. */
export function slipValidity(expiresAt: number, now: number): {
  secondsLeft: number;
  state: 'open' | 'closing' | 'lapsed';
} {
  const secondsLeft = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  const state = secondsLeft <= 0 ? 'lapsed' : secondsLeft <= 5 ? 'closing' : 'open';
  return { secondsLeft, state };
}
